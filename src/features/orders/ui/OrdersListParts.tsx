import { router } from 'expo-router';
import {
  Alert,
  Button,
  EmptyState,
  HorizontalScroll,
  HStack,
  Icon,
  Input,
  SegmentedControl,
  SkeletonListPlaceholder,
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
          <SkeletonListPlaceholder testID="orders.archive.loading" variant="card" count={2} />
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
        <SkeletonListPlaceholder testID="orders.loading" variant="card" count={2} />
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
  archiveCount,
  filterTab,
  archiveSearch,
  onChangeArchiveSearch,
  onChangeTab,
  onOpenMyReviews,
  onOpenMyComplaints,
  onOpenMyTransactions,
  isArchiveTab,
  isLoading,
  error,
  onRetry,
}: {
  readonly counts: { readonly active: number; readonly archive: number; readonly all: number };
  readonly archiveCount?: number;
  readonly filterTab: OrderFilterTab;
  readonly archiveSearch: string;
  readonly onChangeArchiveSearch: (next: string) => void;
  readonly onChangeTab: (tab: OrderFilterTab) => void;
  readonly onOpenMyReviews: () => void;
  readonly onOpenMyComplaints: () => void;
  readonly onOpenMyTransactions: () => void;
  readonly isArchiveTab: boolean;
  readonly isLoading: boolean;
  readonly error: unknown;
  readonly onRetry: () => void;
}) {
  return (
    <VStack gap="md" className="pb-3">
      <VStack gap="xs" className="pt-2">
        <VStack gap="none">
          <Text variant="title">Đơn hàng & Kho ảnh</Text>
          <Text variant="caption" tone="muted">
            Theo dõi tiến trình đơn hàng & Kho ảnh
          </Text>
        </VStack>
        <HorizontalScroll testID="orders.quick-actions">
          <HStack gap="xs" align="center">
            <Button
              testID="orders.my-reviews.open"
              label="Đánh giá của tôi"
              size="sm"
              variant="outline"
              onPress={onOpenMyReviews}
            />
            <Button
              testID="orders.my-complaints.open"
              label="Khiếu nại của tôi"
              size="sm"
              variant="outline"
              onPress={onOpenMyComplaints}
            />
            <Button
              testID="orders.my-transactions.open"
              label="Lịch sử giao dịch"
              size="sm"
              variant="outline"
              onPress={onOpenMyTransactions}
            />
          </HStack>
        </HorizontalScroll>
      </VStack>

      <SegmentedControl
        testIDPrefix="orders.filter"
        options={[
          { value: 'active', label: 'Đang xử lý', count: counts.active },
          {
            value: 'archive',
            label: 'Kho ảnh',
            ...(archiveCount !== undefined ? { count: archiveCount } : {}),
          },
          { value: 'all', label: 'Tất cả', count: counts.all },
        ]}
        value={filterTab}
        onChange={onChangeTab}
      />

      {isArchiveTab ? (
        <Input
          testID="orders.archive.search"
          placeholder="Tìm theo dòng phim, Phòng Lab, mã đơn hoặc khổ phim..."
          value={archiveSearch}
          onChangeText={onChangeArchiveSearch}
          icon={<Icon name="search-outline" size="sm" tone="secondary" />}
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
  hasArchiveSearch = false,
  isLoading,
  hasError,
}: {
  readonly isArchiveTab: boolean;
  readonly hasArchiveSearch?: boolean;
  readonly isLoading: boolean;
  readonly hasError: boolean;
}) {
  if (isLoading || hasError) {
    return null;
  }
  if (isArchiveTab) {
    if (hasArchiveSearch) {
      return (
        <EmptyState
          testID="orders.archive.empty"
          title="Không tìm thấy cuộn phim phù hợp"
          description="Thử từ khóa khác theo tên dòng phim, Phòng Lab, mã đơn hoặc khổ phim."
          icon={<Icon name="search-outline" size="xl" tone="muted" />}
        />
      );
    }
    return (
      <EmptyState
        testID="orders.archive.empty"
        actionTestID="orders.archive.go-services"
        title="Chưa có cuộn phim nào trong Kho ảnh"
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
