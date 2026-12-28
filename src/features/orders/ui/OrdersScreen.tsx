import { router } from 'expo-router';
import { useCallback, useRef, useState } from 'react';
import {
  type FilmArchiveRollSummaryResponse,
  ORDER_STALE_TIME_MS,
  type ServiceOrderSummaryResponse,
} from '@/shared/api';
import { authStore } from '@/shared/domain';
import { useRefreshOnFocus, useScreenIsFocused } from '@/shared/hooks';
import { useStore } from '@/shared/lib';
import { type VirtualizedListRef, VirtualizedScreenList } from '@/shared/ui';
import { MyComplaintsModal, MyReviewsModal, MyTransactionsModal } from '@/shared/widgets';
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

type OrdersListRow =
  | { readonly kind: 'order'; readonly key: string; readonly order: ServiceOrderSummaryResponse }
  | {
      readonly kind: 'archive';
      readonly key: string;
      readonly roll: FilmArchiveRollSummaryResponse;
    };

export function OrdersScreen() {
  const isAuthenticated = useStore(authStore, (state) => state.isAuthenticated);
  const [filterTab, setFilterTab] = useState<OrderFilterTab>('active');
  const [hasOpenedArchive, setHasOpenedArchive] = useState(false);
  const [myReviewsOpen, setMyReviewsOpen] = useState(false);
  const [myComplaintsOpen, setMyComplaintsOpen] = useState(false);
  const [myTransactionsOpen, setMyTransactionsOpen] = useState(false);

  const isFocused = useScreenIsFocused();
  const listRef = useRef<VirtualizedListRef<OrdersListRow> | null>(null);
  const archiveEnabled = filterTab === 'archive' || hasOpenedArchive;
  const { ordersQuery, archiveQuery } = useOrdersListQuery(
    isAuthenticated,
    isFocused,
    archiveEnabled,
  );

  useRefreshOnFocus(
    () => {
      if (!isAuthenticated) {
        return;
      }
      if (ordersQuery.isStale) {
        void ordersQuery.refetch();
      }
      if (hasOpenedArchive && archiveQuery.isStale) {
        void archiveQuery.refetch();
      }
    },
    { minIntervalMs: ORDER_STALE_TIME_MS },
  );

  const handleChangeTab = useCallback((nextTab: OrderFilterTab) => {
    setFilterTab(nextTab);
    listRef.current?.scrollToOffset({ offset: 0, animated: false });
    if (nextTab === 'archive') {
      setHasOpenedArchive(true);
    }
  }, []);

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

  const handleOpenOrder = useCallback((orderId: number) => {
    router.push({ pathname: '/orders/[orderId]', params: { orderId: String(orderId) } });
  }, []);

  const orders = flattenPages(ordersQuery.data?.pages);
  const archiveRolls = flattenPages(archiveQuery.data?.pages);
  const archiveTotal = archiveQuery.data?.pages[0]?.totalElements;
  const counts = countOrdersByTab(orders, archiveTotal);
  const displayedOrders = filterOrdersByTab(orders, filterTab);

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
        listRef={listRef}
        edges="top"
        itemGap="lg"
        data={listData}
        extraData={{ filterTab }}
        keyExtractor={(row) => row.key}
        refreshing={isArchiveTab ? archiveQuery.isRefetching : ordersQuery.isRefetching}
        onRefresh={handleRefresh}
        ListHeaderComponent={
          <OrdersListHeader
            counts={counts}
            archiveCount={archiveTotal}
            filterTab={filterTab}
            onChangeTab={handleChangeTab}
            onOpenMyReviews={() => setMyReviewsOpen(true)}
            onOpenMyComplaints={() => setMyComplaintsOpen(true)}
            onOpenMyTransactions={() => setMyTransactionsOpen(true)}
            isArchiveTab={isArchiveTab}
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
        renderItem={({ item: row }) => {
          if (row.kind === 'archive') {
            return <ArchiveRollSummaryCard roll={row.roll} />;
          }
          return <OrderCardSection order={row.order} onPress={handleOpenOrder} />;
        }}
      />
      {myReviewsOpen ? <MyReviewsModal visible onClose={() => setMyReviewsOpen(false)} /> : null}
      {myComplaintsOpen ? (
        <MyComplaintsModal visible onClose={() => setMyComplaintsOpen(false)} />
      ) : null}
      {myTransactionsOpen ? (
        <MyTransactionsModal visible onClose={() => setMyTransactionsOpen(false)} />
      ) : null}
    </>
  );
}
