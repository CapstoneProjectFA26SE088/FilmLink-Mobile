import { useInfiniteQuery } from '@tanstack/react-query';
import { router } from 'expo-router';
import { useState } from 'react';
import {
  type ConsignmentListingSummaryResponse,
  fetchConsignmentListings,
  filmLinkQueryKeys,
  SIGNED_URL_STALE_TIME_MS,
} from '@/shared/api';
import { authStore, type ConditionGrade, type ConsignmentItemType } from '@/shared/domain';
import { useConsignmentHistory, useRefreshOnFocus } from '@/shared/hooks';
import { useStore } from '@/shared/lib';
import {
  Alert,
  Button,
  Card,
  EmptyState,
  FilterChipGroup,
  Screen,
  SegmentedControl,
  Text,
  VStack,
} from '@/shared/ui';
import {
  CONSIGNMENT_CATALOG_TYPE_FILTERS,
  CONSIGNMENT_GRADE_FILTERS,
  filterPublicListings,
  mapConsignmentApiError,
} from '../model/marketplace';
import { ConsignmentFormSection } from './ConsignmentFormSection';
import { ConsignmentMineSection } from './ConsignmentMineSection';
import { ListingCardSection } from './ListingCardSection';

const CATALOG_PAGE_SIZE = 20;

function AuthPromptCard({ description }: { readonly description: string }) {
  return (
    <Card testID="marketplace.auth-required">
      <VStack gap="sm">
        <Text variant="heading">Đăng nhập để tiếp tục</Text>
        <Text variant="secondary" tone="muted">
          {description}
        </Text>
        <Button
          testID="marketplace.login"
          label="Đăng nhập"
          variant="primary"
          onPress={() => router.push('/(auth)/login')}
        />
      </VStack>
    </Card>
  );
}

function CatalogListingsContent({
  visibleListings,
  allListingsCount,
  hasActiveFilter,
  isPending,
  isError,
  error,
  onResetFilters,
  onRetry,
}: {
  readonly visibleListings: readonly ConsignmentListingSummaryResponse[];
  readonly allListingsCount: number;
  readonly hasActiveFilter: boolean;
  readonly isPending: boolean;
  readonly isError: boolean;
  readonly error: unknown;
  readonly onResetFilters: () => void;
  readonly onRetry: () => void;
}) {
  if (isPending && allListingsCount === 0) {
    return (
      <Card testID="marketplace.loading">
        <Text variant="secondary" tone="muted">
          Đang tải thiết bị ký gửi đang mở bán...
        </Text>
      </Card>
    );
  }
  if (isError && allListingsCount === 0) {
    return (
      <VStack gap="sm">
        <Alert
          testID="marketplace.error"
          tone="danger"
          message={mapConsignmentApiError(error, 'Không thể tải danh sách thiết bị ký gửi.')}
        />
        <Button testID="marketplace.retry" label="Thử lại" variant="outline" onPress={onRetry} />
      </VStack>
    );
  }
  if (visibleListings.length === 0) {
    return (
      <EmptyState
        testID="marketplace.empty"
        actionTestID="marketplace.reset-filter"
        title={
          hasActiveFilter ? 'Không tìm thấy thiết bị phù hợp' : 'Chưa có thiết bị nào đang mở bán'
        }
        description={
          hasActiveFilter
            ? 'Thử xóa bộ lọc hiện tại hoặc tải thêm tin đăng mới từ Film Lab.'
            : 'Hãy tải lại trang hoặc đăng ký ký gửi thiết bị của bạn tại Lab.'
        }
        actionLabel={hasActiveFilter ? 'Xóa bộ lọc' : 'Tải lại'}
        onAction={hasActiveFilter ? onResetFilters : onRetry}
      />
    );
  }
  return (
    <VStack gap="md">
      {visibleListings.map((item) => (
        <ListingCardSection key={item.id} item={item} onExpiredMedia={onRetry} />
      ))}
    </VStack>
  );
}

function MarketplaceCatalogTab({
  selectedItemType,
  selectedGrade,
  onSelectItemType,
  onSelectGrade,
  allListingsCount,
  visibleListings,
  hasActiveFilter,
  isPending,
  isError,
  error,
  isFetchNextPageError,
  hasNextPage,
  isFetchingNextPage,
  onRetry,
  onFetchNextPage,
}: {
  readonly selectedItemType: ConsignmentItemType | 'ALL';
  readonly selectedGrade: ConditionGrade | 'ALL';
  readonly onSelectItemType: (val: ConsignmentItemType | 'ALL') => void;
  readonly onSelectGrade: (val: ConditionGrade | 'ALL') => void;
  readonly allListingsCount: number;
  readonly visibleListings: readonly ConsignmentListingSummaryResponse[];
  readonly hasActiveFilter: boolean;
  readonly isPending: boolean;
  readonly isError: boolean;
  readonly error: unknown;
  readonly isFetchNextPageError: boolean;
  readonly hasNextPage: boolean;
  readonly isFetchingNextPage: boolean;
  readonly onRetry: () => void;
  readonly onFetchNextPage: () => void;
}) {
  return (
    <VStack gap="md">
      <FilterChipGroup
        testIDPrefix="marketplace.type"
        label="Loại thiết bị analog"
        options={CONSIGNMENT_CATALOG_TYPE_FILTERS}
        value={selectedItemType}
        onChange={onSelectItemType}
        scrollable
      />
      <FilterChipGroup
        testIDPrefix="marketplace.grade"
        label="Phân hạng kiểm định Lab"
        options={CONSIGNMENT_GRADE_FILTERS}
        value={selectedGrade}
        onChange={onSelectGrade}
        scrollable
      />

      <CatalogListingsContent
        visibleListings={visibleListings}
        allListingsCount={allListingsCount}
        hasActiveFilter={hasActiveFilter}
        isPending={isPending}
        isError={isError}
        error={error}
        onResetFilters={() => {
          onSelectItemType('ALL');
          onSelectGrade('ALL');
        }}
        onRetry={onRetry}
      />

      {isFetchNextPageError ? (
        <Alert
          testID="marketplace.next-error"
          tone="warning"
          message={mapConsignmentApiError(error, 'Không thể tải thêm thiết bị ký gửi.')}
        />
      ) : null}

      {hasNextPage ? (
        <Button
          testID="marketplace.load-more"
          label={isFetchingNextPage ? 'Đang tải thêm...' : 'Tải thêm'}
          variant="outline"
          disabled={isFetchingNextPage}
          onPress={onFetchNextPage}
        />
      ) : null}
    </VStack>
  );
}

export function MarketplaceScreen() {
  const user = useStore(authStore, (state) => state.user);
  const [activeTab, setActiveTab] = useState<'catalog' | 'consign' | 'mine'>('catalog');
  const [selectedItemType, setSelectedItemType] = useState<ConsignmentItemType | 'ALL'>('ALL');
  const [selectedGrade, setSelectedGrade] = useState<ConditionGrade | 'ALL'>('ALL');

  const history = useConsignmentHistory({ accountId: user?.id ?? null });

  const listingsQuery = useInfiniteQuery({
    queryKey: filmLinkQueryKeys.marketplace.infiniteListings({ size: CATALOG_PAGE_SIZE }),
    queryFn: ({ pageParam }) =>
      fetchConsignmentListings({ page: pageParam, size: CATALOG_PAGE_SIZE }),
    initialPageParam: 0,
    getNextPageParam: (lastPage) => (lastPage.hasNext ? lastPage.page + 1 : undefined),
    staleTime: SIGNED_URL_STALE_TIME_MS,
  });

  useRefreshOnFocus(() => (activeTab === 'catalog' ? listingsQuery.refetch() : undefined));

  const allListings = listingsQuery.data?.pages.flatMap((page) => page.content) ?? [];
  const visibleListings = filterPublicListings(allListings, selectedItemType, selectedGrade);
  const totalCount = listingsQuery.data?.pages[0]?.totalElements ?? allListings.length;
  const hasActiveFilter = selectedItemType !== 'ALL' || selectedGrade !== 'ALL';
  const myReceiptsCount = history.bookings.length + history.purchases.length;

  return (
    <Screen
      testID="marketplace.screen"
      scroll
      edges="top"
      refreshing={activeTab === 'catalog' && listingsQuery.isRefetching}
      onRefresh={activeTab === 'catalog' ? () => void listingsQuery.refetch() : undefined}
    >
      <VStack gap="md">
        <VStack gap="none" className="pt-2">
          <Text variant="title">Chợ ký gửi Thiết bị</Text>
          <Text variant="caption" tone="muted">
            Thiết bị analog đã kiểm định Film Lab · Đặt lịch ký gửi & Nhận tiền qua ngân hàng
          </Text>
        </VStack>

        <SegmentedControl
          testIDPrefix="marketplace.tab"
          options={[
            { value: 'catalog', label: 'Kệ hàng', count: totalCount },
            { value: 'consign', label: 'Ký gửi' },
            { value: 'mine', label: 'Của tôi', count: myReceiptsCount },
          ]}
          value={activeTab}
          onChange={setActiveTab}
        />

        {activeTab === 'catalog' ? (
          <MarketplaceCatalogTab
            selectedItemType={selectedItemType}
            selectedGrade={selectedGrade}
            onSelectItemType={setSelectedItemType}
            onSelectGrade={setSelectedGrade}
            allListingsCount={allListings.length}
            visibleListings={visibleListings}
            hasActiveFilter={hasActiveFilter}
            isPending={listingsQuery.isPending}
            isError={listingsQuery.isError}
            error={listingsQuery.error}
            isFetchNextPageError={listingsQuery.isFetchNextPageError}
            hasNextPage={Boolean(listingsQuery.hasNextPage)}
            isFetchingNextPage={listingsQuery.isFetchingNextPage}
            onRetry={() => void listingsQuery.refetch()}
            onFetchNextPage={() => void listingsQuery.fetchNextPage()}
          />
        ) : null}

        {activeTab === 'consign' ? (
          user ? (
            <ConsignmentFormSection
              onSuccess={() => setActiveTab('catalog')}
              onOpenMineTab={() => setActiveTab('mine')}
              onBookingSaved={history.recordBooking}
            />
          ) : (
            <AuthPromptCard description="Đăng nhập để đặt lịch mang thiết bị tới Film Lab kiểm định ký gửi." />
          )
        ) : null}

        {activeTab === 'mine' ? (
          user ? (
            <ConsignmentMineSection
              bookings={history.bookings}
              purchases={history.purchases}
              isHistoryLoaded={history.isLoaded}
              onUpdatePurchaseStatus={history.updatePurchaseStatus}
            />
          ) : (
            <AuthPromptCard description="Đăng nhập để quản lý tài khoản nhận tiền, đề xuất giá và lịch sử ký gửi." />
          )
        ) : null}
      </VStack>
    </Screen>
  );
}
