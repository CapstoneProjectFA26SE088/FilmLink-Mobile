import { useInfiniteQuery, useQuery } from '@tanstack/react-query';
import { router, useLocalSearchParams } from 'expo-router';
import { useMemo, useState } from 'react';
import {
  fetchConsignmentListings,
  filmLinkQueryKeys,
  SIGNED_URL_STALE_TIME_MS,
  searchPublicFilmLabs,
} from '@/shared/api';
import { authStore, type ConditionGrade, type ConsignmentItemType } from '@/shared/domain';
import { useConsignmentHistory, useRefreshOnFocus } from '@/shared/hooks';
import { firstRouteParam, type RawRouteParam, useStore } from '@/shared/lib';
import { useTheme } from '@/shared/theme';
import {
  Alert,
  Button,
  Card,
  EmptyState,
  FilterChipGroup,
  Icon,
  Input,
  Screen,
  SegmentedControl,
  Text,
  VirtualizedScreenList,
  VStack,
} from '@/shared/ui';
import {
  buildListingFilterParams,
  CONSIGNMENT_CATALOG_TYPE_FILTERS,
  CONSIGNMENT_GRADE_FILTERS,
  CONSIGNMENT_PRICE_RANGE_FILTERS,
  CONSIGNMENT_SORT_OPTIONS,
  type ConsignmentPriceRangeFilter,
  type ConsignmentSortOption,
  filterConsignmentListingsByKeyword,
  mapConsignmentApiError,
} from '../model/marketplace';
import { ConsignmentFormSection } from './ConsignmentFormSection';
import { ConsignmentMineSection } from './ConsignmentMineSection';
import { ListingCardSection } from './ListingCardSection';

type MarketplaceTab = 'catalog' | 'consign' | 'mine';

function resolveMarketplaceTab(raw: string | undefined): MarketplaceTab {
  if (raw === 'consign' || raw === 'mine') {
    return raw;
  }
  return 'catalog';
}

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

function MarketplaceTopSection({
  activeTab,
  totalCount,
  myReceiptsCount,
  onChangeTab,
}: {
  readonly activeTab: 'catalog' | 'consign' | 'mine';
  readonly totalCount: number;
  readonly myReceiptsCount: number;
  readonly onChangeTab: (tab: 'catalog' | 'consign' | 'mine') => void;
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
  selectedItemType,
  selectedGrade,
  selectedPriceRange,
  selectedLabId,
  selectedSort,
  labFilterOptions,
  showLoading,
  showError,
  error,
  onChangeTab,
  onChangeSearch,
  onSelectItemType,
  onSelectGrade,
  onSelectPriceRange,
  onSelectLabId,
  onSelectSort,
  onRetry,
}: {
  readonly activeTab: MarketplaceTab;
  readonly totalCount: number;
  readonly myReceiptsCount: number;
  readonly searchKeyword: string;
  readonly selectedItemType: ConsignmentItemType | 'ALL';
  readonly selectedGrade: ConditionGrade | 'ALL';
  readonly selectedPriceRange: ConsignmentPriceRangeFilter;
  readonly selectedLabId: string;
  readonly selectedSort: ConsignmentSortOption;
  readonly labFilterOptions: readonly { readonly value: string; readonly label: string }[];
  readonly showLoading: boolean;
  readonly showError: boolean;
  readonly error: unknown;
  readonly onChangeTab: (tab: MarketplaceTab) => void;
  readonly onChangeSearch: (value: string) => void;
  readonly onSelectItemType: (value: ConsignmentItemType | 'ALL') => void;
  readonly onSelectGrade: (value: ConditionGrade | 'ALL') => void;
  readonly onSelectPriceRange: (value: ConsignmentPriceRangeFilter) => void;
  readonly onSelectLabId: (value: string) => void;
  readonly onSelectSort: (value: ConsignmentSortOption) => void;
  readonly onRetry: () => void;
}) {
  const { palette } = useTheme();
  return (
    <VStack gap="md" className="pb-3">
      <MarketplaceTopSection
        activeTab={activeTab}
        totalCount={totalCount}
        myReceiptsCount={myReceiptsCount}
        onChangeTab={onChangeTab}
      />
      <Input
        testID="marketplace.search"
        label="Tìm nhanh thiết bị"
        placeholder="Tìm theo tên máy, ống kính hoặc Film Lab..."
        value={searchKeyword}
        onChangeText={onChangeSearch}
        icon={<Icon name="search" size={18} color={palette.textMuted} />}
      />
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
      <FilterChipGroup
        testIDPrefix="marketplace.price"
        label="Khoảng giá"
        options={CONSIGNMENT_PRICE_RANGE_FILTERS}
        value={selectedPriceRange}
        onChange={onSelectPriceRange}
        scrollable
      />
      {labFilterOptions.length > 1 ? (
        <FilterChipGroup
          testIDPrefix="marketplace.lab"
          label="Film Lab kiểm định"
          options={labFilterOptions}
          value={selectedLabId}
          onChange={onSelectLabId}
          scrollable
        />
      ) : null}
      <FilterChipGroup
        testIDPrefix="marketplace.sort"
        label="Sắp xếp"
        options={CONSIGNMENT_SORT_OPTIONS}
        value={selectedSort}
        onChange={onSelectSort}
        scrollable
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
  readonly onChangeTab: (tab: 'catalog' | 'consign' | 'mine') => void;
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
  const [selectedItemType, setSelectedItemType] = useState<ConsignmentItemType | 'ALL'>('ALL');
  const [selectedGrade, setSelectedGrade] = useState<ConditionGrade | 'ALL'>('ALL');
  const [selectedPriceRange, setSelectedPriceRange] = useState<ConsignmentPriceRangeFilter>('ALL');
  const [selectedLabId, setSelectedLabId] = useState<string>('ALL');
  const [selectedSort, setSelectedSort] = useState<ConsignmentSortOption>('newest');

  const activeTab = tabOverride ?? resolveMarketplaceTab(paramTab);
  const history = useConsignmentHistory({ accountId: user?.id ?? null });

  const serverFilterParams = useMemo(() => {
    const parsedLabId = Number(selectedLabId);
    return buildListingFilterParams({
      itemType: selectedItemType,
      grade: selectedGrade,
      priceRange: selectedPriceRange,
      filmLabId:
        selectedLabId !== 'ALL' && Number.isInteger(parsedLabId) && parsedLabId > 0
          ? parsedLabId
          : 'ALL',
      sort: selectedSort,
    });
  }, [selectedGrade, selectedItemType, selectedLabId, selectedPriceRange, selectedSort]);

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

  useRefreshOnFocus(() => (activeTab === 'catalog' ? listingsQuery.refetch() : undefined));

  const allListings = listingsQuery.data?.pages.flatMap((page) => page.content) ?? [];
  const visibleListings = useMemo(
    () => filterConsignmentListingsByKeyword(allListings, searchKeyword),
    [allListings, searchKeyword],
  );
  const totalCount = listingsQuery.data?.pages[0]?.totalElements ?? allListings.length;
  const hasActiveFilter =
    searchKeyword.trim().length > 0 ||
    selectedItemType !== 'ALL' ||
    selectedGrade !== 'ALL' ||
    selectedPriceRange !== 'ALL' ||
    selectedLabId !== 'ALL' ||
    selectedSort !== 'newest';
  const myReceiptsCount = history.bookings.length + history.purchases.length;
  const isInitialLoading = listingsQuery.isPending && allListings.length === 0;
  const isInitialError = listingsQuery.isError && allListings.length === 0;

  if (activeTab === 'catalog') {
    const showEmpty = !isInitialLoading && !isInitialError && visibleListings.length === 0;
    return (
      <VirtualizedScreenList
        testID="marketplace.screen"
        edges="top"
        data={isInitialError ? [] : visibleListings}
        keyExtractor={(item) => String(item.id)}
        refreshing={listingsQuery.isRefetching}
        onRefresh={() => void listingsQuery.refetch()}
        ListHeaderComponent={
          <MarketplaceCatalogHeader
            activeTab={activeTab}
            totalCount={totalCount}
            myReceiptsCount={myReceiptsCount}
            searchKeyword={searchKeyword}
            selectedItemType={selectedItemType}
            selectedGrade={selectedGrade}
            selectedPriceRange={selectedPriceRange}
            selectedLabId={selectedLabId}
            selectedSort={selectedSort}
            labFilterOptions={labFilterOptions}
            showLoading={isInitialLoading}
            showError={isInitialError}
            error={listingsQuery.error}
            onChangeTab={setTabOverride}
            onChangeSearch={setSearchKeyword}
            onSelectItemType={setSelectedItemType}
            onSelectGrade={setSelectedGrade}
            onSelectPriceRange={setSelectedPriceRange}
            onSelectLabId={setSelectedLabId}
            onSelectSort={setSelectedSort}
            onRetry={() => void listingsQuery.refetch()}
          />
        }
        renderItem={({ item }) => (
          <ListingCardSection item={item} onExpiredMedia={() => void listingsQuery.refetch()} />
        )}
        ListEmptyComponent={
          <MarketplaceCatalogEmpty
            show={showEmpty}
            hasActiveFilter={hasActiveFilter}
            onResetFilters={() => {
              setSearchKeyword('');
              setSelectedItemType('ALL');
              setSelectedGrade('ALL');
              setSelectedPriceRange('ALL');
              setSelectedLabId('ALL');
              setSelectedSort('newest');
            }}
            onRetry={() => void listingsQuery.refetch()}
          />
        }
        ListFooterComponent={
          <MarketplaceCatalogFooter
            isFetchNextPageError={listingsQuery.isFetchNextPageError}
            hasNextPage={Boolean(listingsQuery.hasNextPage)}
            isFetchingNextPage={listingsQuery.isFetchingNextPage}
            error={listingsQuery.error}
            onFetchNextPage={() => void listingsQuery.fetchNextPage()}
          />
        }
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
