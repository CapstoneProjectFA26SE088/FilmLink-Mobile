import { useInfiniteQuery } from '@tanstack/react-query';
import { router } from 'expo-router';
import { useState } from 'react';
import {
  type FilmArchiveRollSummaryResponse,
  filmLinkApi,
  filmLinkQueryKeys,
  getOrderListRefetchInterval,
  ORDER_STALE_TIME_MS,
  type ServiceOrderSummaryResponse,
  SIGNED_URL_STALE_TIME_MS,
} from '@/shared/api';
import { authStore, type OrderActionDraft, OrderActionDraftSchema } from '@/shared/domain';
import { useDraftPersistence, useRefreshOnFocus } from '@/shared/hooks';
import { useStore } from '@/shared/lib';
import {
  Alert,
  Button,
  Card,
  DraftRecoveryBanner,
  EmptyState,
  HStack,
  Icon,
  SegmentedControl,
  Text,
  VirtualizedScreenList,
  VStack,
} from '@/shared/ui';
import { MyReviewsModal } from '@/shared/widgets';
import {
  countOrdersByTab,
  filterOrdersByTab,
  flattenPages,
  mapOrderApiError,
  type OrderFilterTab,
} from '../model/orders';
import { ArchiveRollSummaryCard } from './ArchiveSection';
import { OrderCardSection } from './OrderCardSection';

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

function OrdersTabStatus({
  isArchiveTab,
  isLoading,
  error,
  onRetry,
}: {
  readonly isArchiveTab: boolean;
  readonly isLoading: boolean;
  readonly error: unknown;
  readonly onRetry: () => void;
}) {
  if (isArchiveTab) {
    return (
      <>
        {isLoading ? (
          <Card testID="orders.archive.loading" tone="muted">
            <Text variant="secondary" tone="muted">
              Đang tải Lưu trữ số cuộn phim...
            </Text>
          </Card>
        ) : null}

        {error ? (
          <VStack gap="sm">
            <Alert testID="orders.archive.error" tone="danger" message={mapOrderApiError(error)} />
            <Button
              testID="orders.archive.retry"
              label="Thử lại"
              variant="outline"
              size="sm"
              onPress={onRetry}
            />
          </VStack>
        ) : null}
      </>
    );
  }

  return (
    <>
      {isLoading ? (
        <Card testID="orders.loading" tone="muted">
          <Text variant="secondary" tone="muted">
            Đang tải danh sách đơn hàng...
          </Text>
        </Card>
      ) : null}

      {error ? (
        <VStack gap="sm">
          <Alert testID="orders.error" tone="danger" message={mapOrderApiError(error)} />
          <Button
            testID="orders.retry"
            label="Thử lại"
            variant="outline"
            size="sm"
            onPress={onRetry}
          />
        </VStack>
      ) : null}
    </>
  );
}

function OrdersListHeader({
  counts,
  filterTab,
  onChangeTab,
  onOpenMyReviews,
  isArchiveTab,
  hasRecoverableDraft,
  pendingRetry,
  lastErrorDetail,
  lastSavedAt,
  onRestoreDraft,
  onDiscardDraft,
  isLoading,
  error,
  onRetry,
}: {
  readonly counts: { readonly active: number; readonly archive: number; readonly all: number };
  readonly filterTab: OrderFilterTab;
  readonly onChangeTab: (tab: OrderFilterTab) => void;
  readonly onOpenMyReviews: () => void;
  readonly isArchiveTab: boolean;
  readonly hasRecoverableDraft: boolean;
  readonly pendingRetry: boolean;
  readonly lastErrorDetail: string | null;
  readonly lastSavedAt: string | null;
  readonly onRestoreDraft: () => void;
  readonly onDiscardDraft: () => void;
  readonly isLoading: boolean;
  readonly error: unknown;
  readonly onRetry: () => void;
}) {
  return (
    <VStack gap="md" className="pb-3">
      <HStack justify="between" align="center" gap="sm" className="pt-2">
        <VStack gap="none" className="min-w-0 flex-1">
          <Text variant="title">Đơn hàng & Lưu trữ số</Text>
          <Text variant="caption" tone="muted">
            Theo dõi tiến độ tráng scan 6 bước & Lưu trữ ảnh số
          </Text>
        </VStack>
        <Button
          testID="orders.my-reviews.open"
          label="Đánh giá của tôi"
          size="sm"
          variant="outline"
          onPress={onOpenMyReviews}
        />
      </HStack>

      <SegmentedControl
        testIDPrefix="orders.filter"
        options={[
          { value: 'active', label: 'Đang xử lý', count: counts.active },
          { value: 'archive', label: 'Lưu trữ số', count: counts.archive },
          { value: 'all', label: 'Tất cả', count: counts.all },
        ]}
        value={filterTab}
        onChange={onChangeTab}
      />

      {!isArchiveTab ? (
        <DraftRecoveryBanner
          testID="orders.action.draft-recovery"
          visible={hasRecoverableDraft}
          pendingRetry={pendingRetry}
          lastErrorDetail={lastErrorDetail}
          lastSavedAt={lastSavedAt}
          onRestore={onRestoreDraft}
          onDiscard={onDiscardDraft}
        />
      ) : null}

      <OrdersTabStatus
        isArchiveTab={isArchiveTab}
        isLoading={isLoading}
        error={error}
        onRetry={onRetry}
      />
    </VStack>
  );
}

function OrdersListEmpty({
  isArchiveTab,
  isLoading,
  hasError,
}: {
  readonly isArchiveTab: boolean;
  readonly isLoading: boolean;
  readonly hasError: boolean;
}) {
  if (isLoading || hasError) {
    return null;
  }
  if (isArchiveTab) {
    return (
      <EmptyState
        testID="orders.archive.empty"
        actionTestID="orders.archive.go-services"
        title="Chưa có cuộn phim nào trong Lưu trữ số"
        description="Khi Phòng Lab giao file scan ở bước QC, ảnh xem trước và link full-res sẽ tự động xuất hiện tại đây."
        actionLabel="Đặt tráng & scan ngay"
        icon={<Icon name="images-outline" size="xl" tone="muted" />}
        onAction={() => router.push('/(tabs)/services')}
      />
    );
  }
  return (
    <EmptyState
      testID="orders.empty"
      actionTestID="orders.go-services"
      title="Chưa có đơn hàng nào trong mục này"
      description="Đặt lịch tráng & scan tại các Phòng Lab đối tác để theo dõi trực tuyến."
      actionLabel="Đặt tráng phim ngay"
      icon={<Icon name="receipt-outline" size="xl" tone="muted" />}
      onAction={() => router.push('/(tabs)/services')}
    />
  );
}

function OrdersLoadMoreFooter({
  isArchiveTab,
  hasNextPage,
  isFetchingNextPage,
  onLoadMore,
}: {
  readonly isArchiveTab: boolean;
  readonly hasNextPage: boolean;
  readonly isFetchingNextPage: boolean;
  readonly onLoadMore: () => void;
}) {
  if (!hasNextPage) {
    return null;
  }
  if (isArchiveTab) {
    return (
      <ViewFooterButton
        testID="orders.archive.load-more"
        label={isFetchingNextPage ? 'Đang tải thêm...' : 'Tải thêm cuộn phim'}
        loading={isFetchingNextPage}
        onPress={onLoadMore}
      />
    );
  }
  return (
    <ViewFooterButton
      testID="orders.load-more"
      label={isFetchingNextPage ? 'Đang tải thêm...' : 'Tải thêm đơn hàng'}
      loading={isFetchingNextPage}
      onPress={onLoadMore}
    />
  );
}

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

  const ordersQuery = useInfiniteQuery({
    queryKey: filmLinkQueryKeys.orders.infinite({ size: 20 }),
    initialPageParam: 0,
    queryFn: ({ pageParam }) => filmLinkApi.fetchServiceOrders({ page: pageParam, size: 20 }),
    getNextPageParam: (lastPage) => (lastPage.hasNext ? lastPage.page + 1 : undefined),
    enabled: isAuthenticated,
    staleTime: ORDER_STALE_TIME_MS,
    refetchInterval: (query) => getOrderListRefetchInterval(flattenPages(query.state.data?.pages)),
    refetchIntervalInBackground: false,
  });

  const archiveQuery = useInfiniteQuery({
    queryKey: filmLinkQueryKeys.archive.infinite({ size: 20 }),
    initialPageParam: 0,
    queryFn: ({ pageParam }) => filmLinkApi.fetchFilmArchive({ page: pageParam, size: 20 }),
    getNextPageParam: (lastPage) => (lastPage.hasNext ? lastPage.page + 1 : undefined),
    enabled: isAuthenticated,
    staleTime: SIGNED_URL_STALE_TIME_MS,
  });

  useRefreshOnFocus(() => {
    if (!isAuthenticated) {
      return;
    }
    void ordersQuery.refetch();
    void archiveQuery.refetch();
  });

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

function ViewFooterButton({
  testID,
  label,
  loading,
  onPress,
}: {
  readonly testID: string;
  readonly label: string;
  readonly loading: boolean;
  readonly onPress: () => void;
}) {
  return (
    <VStack gap="none" className="pt-3">
      <Button
        testID={testID}
        label={label}
        variant="outline"
        size="md"
        loading={loading}
        onPress={onPress}
      />
    </VStack>
  );
}
