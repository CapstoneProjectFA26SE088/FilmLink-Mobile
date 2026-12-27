import { useLocalSearchParams } from 'expo-router';
import { useCallback, useMemo, useState } from 'react';
import type { ConsignmentListingSummaryResponse } from '@/shared/api';
import { authStore, type ConsignmentItemType } from '@/shared/domain';
import { useConsignmentHistory, useRefreshOnFocus } from '@/shared/hooks';
import { firstRouteParam, type RawRouteParam, useStore } from '@/shared/lib';
import { Screen, VirtualizedScreenList, VStack } from '@/shared/ui';
import {
  areMarketplaceFiltersEqual,
  buildListingFilterParams,
  type ConsignmentSortOption,
  countActiveMarketplaceFilters,
  DEFAULT_MARKETPLACE_FILTERS,
  filterConsignmentListingsByKeyword,
  type MarketplaceFilterValues,
} from '../model/marketplace';
import { useMarketplaceCatalogQueries } from '../queries/useMarketplaceCatalogQueries';
import { ListingCardSection } from './ListingCardSection';
import {
  MarketplaceCatalogEmpty,
  MarketplaceCatalogFooter,
  MarketplaceCatalogHeader,
  MarketplaceSecondaryContent,
  type MarketplaceTab,
  MarketplaceTopSection,
  resolveMarketplaceTab,
  resolveNumericLabId,
} from './MarketplaceScreenParts';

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

  const { labsQuery, listingsQuery } = useMarketplaceCatalogQueries({
    activeTab,
    serverFilterParams,
    includeLabFilter: filterOpen,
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
