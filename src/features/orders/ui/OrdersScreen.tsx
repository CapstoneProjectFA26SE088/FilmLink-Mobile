import { useState } from 'react';
import {
  type FilmArchiveRollSummaryResponse,
  ORDER_STALE_TIME_MS,
  type ServiceOrderSummaryResponse,
} from '@/shared/api';
import { authStore, type OrderActionDraft, OrderActionDraftSchema } from '@/shared/domain';
import { useDraftPersistence, useRefreshOnFocus, useScreenIsFocused } from '@/shared/hooks';
import { useStore } from '@/shared/lib';
import { VirtualizedScreenList } from '@/shared/ui';
import { MyReviewsModal } from '@/shared/widgets';
import {
  countOrdersByTab,
  filterOrdersByTab,
  flattenPages,
  type OrderFilterTab,
} from '../model/orders';
import { useOrdersListQuery } from '../queries/useOrdersListQuery';
import { ArchiveRollSummaryCard } from './ArchiveSection';
import { OrderCardSection } from './OrderCardSection';
import { OrdersListEmpty, OrdersListHeader, OrdersLoadMoreFooter } from './OrdersListParts';

const INITIAL_ORDER_ACTION_DRAFT: OrderActionDraft = {
  activeOrderId: null,
  cancelReason: '',
};

function isOrderActionDraftEmpty(draft: OrderActionDraft): boolean {
  return draft.activeOrderId === null && draft.cancelReason.trim().length === 0;
}

type OrdersListRow =
  | { readonly kind: 'order'; readonly key: string; readonly order: ServiceOrderSummaryResponse }
  | {
      readonly kind: 'archive';
      readonly key: string;
      readonly roll: FilmArchiveRollSummaryResponse;
    };

export function OrdersScreen() {
  const user = useStore(authStore, (state) => state.user);
  const isAuthenticated = useStore(authStore, (state) => state.isAuthenticated);
  const [filterTab, setFilterTab] = useState<OrderFilterTab>('active');
  const [cancellingOrderId, setCancellingOrderId] = useState<number | null>(null);
  const [myReviewsOpen, setMyReviewsOpen] = useState(false);

  const {
    draft: actionDraft,
    hasRecoverableDraft,
    pendingRetry,
    lastErrorDetail,
    lastSavedAt,
    updateDraft: updateActionDraft,
    restoreDraft: restoreActionDraft,
    clearDraft: clearActionDraft,
  } = useDraftPersistence<OrderActionDraft>({
    flowKey: 'orders_action_draft',
    accountId: user?.id ?? null,
    schema: OrderActionDraftSchema,
    initialDraft: INITIAL_ORDER_ACTION_DRAFT,
    isEmpty: isOrderActionDraftEmpty,
  });

  const isFocused = useScreenIsFocused();
  const { ordersQuery, archiveQuery } = useOrdersListQuery(isAuthenticated, isFocused);

  useRefreshOnFocus(
    () => {
      if (!isAuthenticated) {
        return;
      }
      if (ordersQuery.isStale) {
        void ordersQuery.refetch();
      }
      if (archiveQuery.isStale) {
        void archiveQuery.refetch();
      }
    },
    { minIntervalMs: ORDER_STALE_TIME_MS },
  );

  const handleRefresh = () => {
    if (!isAuthenticated) {
      return;
    }
    if (filterTab === 'archive') {
      void archiveQuery.refetch();
      return;
    }
    void ordersQuery.refetch();
  };

  const orders = flattenPages(ordersQuery.data?.pages);
  const archiveRolls = flattenPages(archiveQuery.data?.pages);
  const archiveTotal = archiveQuery.data?.pages[0]?.totalElements;
  const counts = countOrdersByTab(orders, archiveTotal);
  const displayedOrders = filterOrdersByTab(orders, filterTab);
  const activeCancelOrderId = cancellingOrderId ?? actionDraft.activeOrderId;

  const handleRestoreActionDraft = () => {
    const restored = restoreActionDraft();
    if (restored?.activeOrderId) {
      setCancellingOrderId(restored.activeOrderId);
    }
  };

  const isArchiveTab = filterTab === 'archive';
  const isOrdersLoading = isAuthenticated && ordersQuery.isLoading;
  const isArchiveLoading = isAuthenticated && archiveQuery.isLoading;
  const listData: readonly OrdersListRow[] = isArchiveTab
    ? archiveRolls.map((roll) => ({
        kind: 'archive' as const,
        key: `archive-${roll.archiveRollId}`,
        roll,
      }))
    : displayedOrders.map((order) => ({
        kind: 'order' as const,
        key: `order-${order.id}`,
        order,
      }));

  const activeLoading = isArchiveTab ? isArchiveLoading : isOrdersLoading;
  const activeError = isArchiveTab
    ? archiveQuery.error
    : ordersQuery.isError
      ? ordersQuery.error
      : null;

  return (
    <>
      <VirtualizedScreenList
        testID="orders.screen"
        edges="top"
        data={listData}
        extraData={{
          filterTab,
          activeCancelOrderId,
          cancelReason: actionDraft.cancelReason,
        }}
        keyExtractor={(row) => row.key}
        refreshing={isArchiveTab ? archiveQuery.isRefetching : ordersQuery.isRefetching}
        onRefresh={handleRefresh}
        ListHeaderComponent={
          <OrdersListHeader
            counts={counts}
            filterTab={filterTab}
            onChangeTab={setFilterTab}
            onOpenMyReviews={() => setMyReviewsOpen(true)}
            isArchiveTab={isArchiveTab}
            hasRecoverableDraft={hasRecoverableDraft}
            pendingRetry={pendingRetry}
            lastErrorDetail={lastErrorDetail}
            lastSavedAt={lastSavedAt}
            onRestoreDraft={handleRestoreActionDraft}
            onDiscardDraft={() => void clearActionDraft()}
            isLoading={activeLoading}
            error={activeError}
            onRetry={() => void (isArchiveTab ? archiveQuery.refetch() : ordersQuery.refetch())}
          />
        }
        ListEmptyComponent={
          <OrdersListEmpty
            isArchiveTab={isArchiveTab}
            isLoading={activeLoading}
            hasError={Boolean(activeError)}
          />
        }
        ListFooterComponent={
          <OrdersLoadMoreFooter
            isArchiveTab={isArchiveTab}
            hasNextPage={Boolean(isArchiveTab ? archiveQuery.hasNextPage : ordersQuery.hasNextPage)}
            isFetchingNextPage={
              isArchiveTab ? archiveQuery.isFetchingNextPage : ordersQuery.isFetchingNextPage
            }
            onLoadMore={() =>
              void (isArchiveTab ? archiveQuery.fetchNextPage() : ordersQuery.fetchNextPage())
            }
          />
        }
        renderItem={({ item: row, index }) => {
          if (row.kind === 'archive') {
            return <ArchiveRollSummaryCard roll={row.roll} />;
          }
          return (
            <OrderCardSection
              order={row.order}
              defaultExpanded={index === 0}
              isCancelOpen={activeCancelOrderId === row.order.id}
              cancelReason={activeCancelOrderId === row.order.id ? actionDraft.cancelReason : ''}
              onOpenCancel={(orderId) => {
                setCancellingOrderId(orderId);
                updateActionDraft((prev) => ({
                  activeOrderId: orderId,
                  cancelReason: prev.activeOrderId === orderId ? prev.cancelReason : '',
                }));
              }}
              onCloseCancel={() => {
                setCancellingOrderId(null);
                void clearActionDraft();
              }}
              onChangeCancelReason={(cancelReason) => {
                updateActionDraft({ activeOrderId: activeCancelOrderId, cancelReason });
              }}
              onCancelSuccess={() => {
                setCancellingOrderId(null);
                void clearActionDraft();
              }}
            />
          );
        }}
      />
      <MyReviewsModal visible={myReviewsOpen} onClose={() => setMyReviewsOpen(false)} />
    </>
  );
}
