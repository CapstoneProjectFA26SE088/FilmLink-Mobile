import { useInfiniteQuery, useQuery } from '@tanstack/react-query';
import { router, useLocalSearchParams } from 'expo-router';
import { useCallback, useMemo, useState } from 'react';
import {
  type ConsignmentListingSummaryResponse,
  fetchConsignmentListings,
  filmLinkQueryKeys,
  SIGNED_URL_STALE_TIME_MS,
  searchPublicFilmLabs,
} from '@/shared/api';
import { authStore, type ConsignmentItemType } from '@/shared/domain';
import { useConsignmentHistory, useRefreshOnFocus } from '@/shared/hooks';
import { firstRouteParam, type RawRouteParam, useStore } from '@/shared/lib';
import {
  Alert,
  Button,
  Card,
  EmptyState,
  Screen,
  SegmentedControl,
  Text,
  VirtualizedScreenList,
  VStack,
} from '@/shared/ui';
import {
  areMarketplaceFiltersEqual,
  buildListingFilterParams,
  type ConsignmentSortOption,
  countActiveMarketplaceFilters,
  DEFAULT_MARKETPLACE_FILTERS,
  filterConsignmentListingsByKeyword,
  type MarketplaceFilterValues,
  mapConsignmentApiError,
} from '../model/marketplace';
import { ConsignmentFormSection } from './ConsignmentFormSection';
import { ConsignmentMineSection } from './ConsignmentMineSection';
import { ListingCardSection } from './ListingCardSection';
import { MarketplaceFilterPanel } from './MarketplaceFilterPanel';

type MarketplaceTab = 'catalog' | 'consign' | 'mine';

function resolveMarketplaceTab(raw: string | undefined): MarketplaceTab {
  if (raw === 'consign' || raw === 'mine') {
    return raw;
  }
  return 'catalog';
}

const CATALOG_PAGE_SIZE = 20;

function resolveNumericLabId(rawLabId: string): number | 'ALL' {
  const parsedLabId = Number(rawLabId);
  return rawLabId !== 'ALL' && Number.isInteger(parsedLabId) && parsedLabId > 0
    ? parsedLabId
    : 'ALL';
}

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

function MarketplaceTopSection({
  activeTab,
  totalCount,
  myReceiptsCount,
  onChangeTab,
}: {
  readonly activeTab: MarketplaceTab;
  readonly totalCount: number;
  readonly myReceiptsCount: number;
  readonly onChangeTab: (tab: MarketplaceTab) => void;
}) {
  return (
    <>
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
        onChange={onChangeTab}
      />
    </>
  );
}

function MarketplaceCatalogHeader({
  activeTab,
  totalCount,
  myReceiptsCount,
  searchKeyword,
  appliedFilters,
  filterOpen,
  labFilterOptions,
  showLoading,
  showError,
  error,
  onChangeTab,
  onChangeSearch,
  onToggleFilter,
  onApplyFilters,
  onQuickChangeSort,
  onQuickChangeItemType,
  onRetry,
}: {
  readonly activeTab: MarketplaceTab;
  readonly totalCount: number;
  readonly myReceiptsCount: number;
  readonly searchKeyword: string;
  readonly appliedFilters: MarketplaceFilterValues;
  readonly filterOpen: boolean;
  readonly labFilterOptions: readonly { readonly value: string; readonly label: string }[];
  readonly showLoading: boolean;
  readonly showError: boolean;
  readonly error: unknown;
  readonly onChangeTab: (tab: MarketplaceTab) => void;
  readonly onChangeSearch: (value: string) => void;
  readonly onToggleFilter: () => void;
  readonly onApplyFilters: (filters: MarketplaceFilterValues) => void;
  readonly onQuickChangeSort: (sort: ConsignmentSortOption) => void;
  readonly onQuickChangeItemType: (itemType: ConsignmentItemType | 'ALL') => void;
  readonly onRetry: () => void;
}) {
  return (
    <VStack gap="md" className="pb-3">
      <MarketplaceTopSection
        activeTab={activeTab}
        totalCount={totalCount}
        myReceiptsCount={myReceiptsCount}
        onChangeTab={onChangeTab}
      />
      <MarketplaceFilterPanel
        searchKeyword={searchKeyword}
        onChangeSearch={onChangeSearch}
        appliedFilters={appliedFilters}
        expanded={filterOpen}
        labFilterOptions={labFilterOptions}
        onToggle={onToggleFilter}
        onApply={onApplyFilters}
        onQuickChangeSort={onQuickChangeSort}
        onQuickChangeItemType={onQuickChangeItemType}
      />
      {showLoading ? (
        <Card testID="marketplace.loading">
          <Text variant="secondary" tone="muted">
            Đang tải thiết bị ký gửi đang mở bán...
          </Text>
        </Card>
      ) : null}
      {showError ? (
        <VStack gap="sm">
          <Alert
            testID="marketplace.error"
            tone="danger"
            message={mapConsignmentApiError(error, 'Không thể tải danh sách thiết bị ký gửi.')}
          />
          <Button testID="marketplace.retry" label="Thử lại" variant="outline" onPress={onRetry} />
        </VStack>
      ) : null}
    </VStack>
  );
}

function MarketplaceCatalogFooter({
  isFetchNextPageError,
  hasNextPage,
  isFetchingNextPage,
  error,
  onFetchNextPage,
}: {
  readonly isFetchNextPageError: boolean;
  readonly hasNextPage: boolean;
  readonly isFetchingNextPage: boolean;
  readonly error: unknown;
  readonly onFetchNextPage: () => void;
}) {
  if (!isFetchNextPageError && !hasNextPage) {
    return null;
  }
  return (
    <VStack gap="md" className="pt-3">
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

function MarketplaceCatalogEmpty({
  show,
  hasActiveFilter,
  onResetFilters,
  onRetry,
}: {
  readonly show: boolean;
  readonly hasActiveFilter: boolean;
  readonly onResetFilters: () => void;
  readonly onRetry: () => void;
}) {
  if (!show) {
    return null;
  }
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

function MarketplaceSecondaryContent({
  activeTab,
  isAuthenticated,
  history,
  onChangeTab,
}: {
  readonly activeTab: 'consign' | 'mine';
  readonly isAuthenticated: boolean;
  readonly history: ReturnType<typeof useConsignmentHistory>;
  readonly onChangeTab: (tab: MarketplaceTab) => void;
}) {
  if (!isAuthenticated) {
    return (
      <AuthPromptCard
        description={
          activeTab === 'consign'
            ? 'Đăng nhập để đặt lịch mang thiết bị tới Film Lab kiểm định ký gửi.'
            : 'Đăng nhập để quản lý tài khoản nhận tiền, đề xuất giá và lịch sử ký gửi.'
        }
      />
    );
  }
  if (activeTab === 'consign') {
    return (
      <ConsignmentFormSection
        onSuccess={() => onChangeTab('catalog')}
        onOpenMineTab={() => onChangeTab('mine')}
        onBookingSaved={history.recordBooking}
      />
    );
  }
  return (
    <ConsignmentMineSection
      bookings={history.bookings}
      purchases={history.purchases}
      isHistoryLoaded={history.isLoaded}
      onUpdatePurchaseStatus={history.updatePurchaseStatus}
    />
  );
}

export function MarketplaceScreen() {
  const params = useLocalSearchParams<{ tab?: RawRouteParam }>();
  const paramTab = firstRouteParam(params.tab);
  const user = useStore(authStore, (state) => state.user);
  const [tabOverride, setTabOverride] = useState<MarketplaceTab | null>(null);
  const [searchKeyword, setSearchKeyword] = useState('');
  const [appliedFilters, setAppliedFilters] = useState<MarketplaceFilterValues>(
    DEFAULT_MARKETPLACE_FILTERS,
  );
  const [filterOpen, setFilterOpen] = useState(false);

  const activeTab = tabOverride ?? resolveMarketplaceTab(paramTab);
  const history = useConsignmentHistory({ accountId: user?.id ?? null });

  const serverFilterParams = useMemo(
    () =>
      buildListingFilterParams({
        itemType: appliedFilters.itemType,
        grade: appliedFilters.grade,
        priceRange: appliedFilters.priceRange,
        filmLabId: resolveNumericLabId(appliedFilters.labId),
        sort: appliedFilters.sort,
      }),
    [appliedFilters],
  );

  const labsQuery = useQuery({
    queryKey: filmLinkQueryKeys.labs.list({ page: 0, size: 30 }),
    queryFn: () => searchPublicFilmLabs({ page: 0, size: 30 }),
    enabled: activeTab === 'catalog',
    staleTime: SIGNED_URL_STALE_TIME_MS,
  });

  const labFilterOptions = useMemo<{ readonly value: string; readonly label: string }[]>(
    () => [
      { value: 'ALL', label: 'Tất cả Lab' },
      ...(labsQuery.data?.content ?? []).map((lab) => ({
        value: String(lab.id),
        label: lab.labName,
      })),
    ],
    [labsQuery.data],
  );

  const listingsQuery = useInfiniteQuery({
    queryKey: filmLinkQueryKeys.marketplace.infiniteListings({
      ...serverFilterParams,
      size: CATALOG_PAGE_SIZE,
    }),
    queryFn: ({ pageParam }) =>
      fetchConsignmentListings({ ...serverFilterParams, page: pageParam, size: CATALOG_PAGE_SIZE }),
    initialPageParam: 0,
    getNextPageParam: (lastPage) => (lastPage.hasNext ? lastPage.page + 1 : undefined),
    staleTime: SIGNED_URL_STALE_TIME_MS,
  });

  const { refetch, fetchNextPage, hasNextPage, isFetchingNextPage, isFetchNextPageError } =
    listingsQuery;

  const handleFocusRefresh = useCallback(
    () => (activeTab === 'catalog' ? refetch() : undefined),
    [activeTab, refetch],
  );
  useRefreshOnFocus(handleFocusRefresh);

  const handleRefresh = useCallback(() => {
    void refetch();
  }, [refetch]);

  const handleApplyFilters = useCallback(
    (nextFilters: MarketplaceFilterValues) => {
      setFilterOpen(false);
      if (areMarketplaceFiltersEqual(nextFilters, appliedFilters)) {
        if (listingsQuery.isError) {
          void refetch();
        }
        return;
      }
      setAppliedFilters(nextFilters);
    },
    [appliedFilters, listingsQuery.isError, refetch],
  );

  const handleQuickChangeSort = useCallback((sort: ConsignmentSortOption) => {
    setAppliedFilters((prev) => ({ ...prev, sort }));
  }, []);

  const handleQuickChangeItemType = useCallback((itemType: ConsignmentItemType | 'ALL') => {
    setAppliedFilters((prev) => ({ ...prev, itemType }));
  }, []);

  const handleResetFilters = useCallback(() => {
    setSearchKeyword('');
    setAppliedFilters(DEFAULT_MARKETPLACE_FILTERS);
    setFilterOpen(false);
  }, []);

  const handleToggleFilter = useCallback(() => {
    setFilterOpen((prev) => !prev);
  }, []);

  const allListings = useMemo(
    () => listingsQuery.data?.pages.flatMap((page) => page.content) ?? [],
    [listingsQuery.data],
  );
  const visibleListings = useMemo(
    () => filterConsignmentListingsByKeyword(allListings, searchKeyword),
    [allListings, searchKeyword],
  );
  const totalCount = listingsQuery.data?.pages[0]?.totalElements ?? allListings.length;
  const hasActiveFilter =
    searchKeyword.trim().length > 0 || countActiveMarketplaceFilters(appliedFilters) > 0;
  const myReceiptsCount = history.bookings.length + history.purchases.length;
  const isInitialLoading = listingsQuery.isPending && allListings.length === 0;
  const isInitialError = listingsQuery.isError && allListings.length === 0;
  const showEmpty = !isInitialLoading && !isInitialError && visibleListings.length === 0;

  const keyExtractor = useCallback(
    (item: ConsignmentListingSummaryResponse) => String(item.id),
    [],
  );
  const renderItem = useCallback(
    ({ item }: { readonly item: ConsignmentListingSummaryResponse }) => (
      <ListingCardSection item={item} onExpiredMedia={handleRefresh} />
    ),
    [handleRefresh],
  );

  const headerComponent = useMemo(
    () => (
      <MarketplaceCatalogHeader
        activeTab={activeTab}
        totalCount={totalCount}
        myReceiptsCount={myReceiptsCount}
        searchKeyword={searchKeyword}
        appliedFilters={appliedFilters}
        filterOpen={filterOpen}
        labFilterOptions={labFilterOptions}
        showLoading={isInitialLoading}
        showError={isInitialError}
        error={listingsQuery.error}
        onChangeTab={setTabOverride}
        onChangeSearch={setSearchKeyword}
        onToggleFilter={handleToggleFilter}
        onApplyFilters={handleApplyFilters}
        onQuickChangeSort={handleQuickChangeSort}
        onQuickChangeItemType={handleQuickChangeItemType}
        onRetry={handleRefresh}
      />
    ),
    [
      activeTab,
      appliedFilters,
      filterOpen,
      handleApplyFilters,
      handleQuickChangeItemType,
      handleQuickChangeSort,
      handleRefresh,
      handleToggleFilter,
      isInitialError,
      isInitialLoading,
      labFilterOptions,
      listingsQuery.error,
      myReceiptsCount,
      searchKeyword,
      totalCount,
    ],
  );

  const emptyComponent = useMemo(
    () => (
      <MarketplaceCatalogEmpty
        show={showEmpty}
        hasActiveFilter={hasActiveFilter}
        onResetFilters={handleResetFilters}
        onRetry={handleRefresh}
      />
    ),
    [handleRefresh, handleResetFilters, hasActiveFilter, showEmpty],
  );

  const footerComponent = useMemo(
    () => (
      <MarketplaceCatalogFooter
        isFetchNextPageError={isFetchNextPageError}
        hasNextPage={Boolean(hasNextPage)}
        isFetchingNextPage={isFetchingNextPage}
        error={listingsQuery.error}
        onFetchNextPage={() => void fetchNextPage()}
      />
    ),
    [fetchNextPage, hasNextPage, isFetchNextPageError, isFetchingNextPage, listingsQuery.error],
  );

  if (activeTab === 'catalog') {
    return (
      <VirtualizedScreenList
        testID="marketplace.screen"
        edges="top"
        numColumns={2}
        data={isInitialError ? [] : visibleListings}
        keyExtractor={keyExtractor}
        refreshing={listingsQuery.isRefetching}
        onRefresh={handleRefresh}
        ListHeaderComponent={headerComponent}
        renderItem={renderItem}
        ListEmptyComponent={emptyComponent}
        ListFooterComponent={footerComponent}
      />
    );
  }

  return (
    <Screen testID="marketplace.screen" scroll edges="top">
      <VStack gap="md">
        <MarketplaceTopSection
          activeTab={activeTab}
          totalCount={totalCount}
          myReceiptsCount={myReceiptsCount}
          onChangeTab={setTabOverride}
        />
        <MarketplaceSecondaryContent
          activeTab={activeTab}
          isAuthenticated={Boolean(user)}
          history={history}
          onChangeTab={setTabOverride}
        />
      </VStack>
    </Screen>
  );
}
