import { router } from 'expo-router';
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
  VStack,
} from '@/shared/ui';
import { mapOrderApiError, type OrderFilterTab } from '../model/orders';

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

export function OrdersTabStatus({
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

export function OrdersListHeader({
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

export function OrdersListEmpty({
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

export function OrdersLoadMoreFooter({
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
