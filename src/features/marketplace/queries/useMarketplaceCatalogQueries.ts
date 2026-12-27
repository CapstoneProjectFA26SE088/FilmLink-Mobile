import { useInfiniteQuery, useQuery } from '@tanstack/react-query';
import {
  fetchConsignmentListings,
  filmLinkQueryKeys,
  SIGNED_URL_STALE_TIME_MS,
  searchPublicFilmLabs,
} from '@/shared/api';

export const CATALOG_PAGE_SIZE = 10;
export const CATALOG_LAB_FILTER_PAGE_SIZE = 30;

export function useMarketplaceCatalogQueries({
  activeTab,
  serverFilterParams,
  includeLabFilter = true,
}: {
  readonly activeTab: 'catalog' | 'consign' | 'mine';
  readonly serverFilterParams: Record<string, unknown>;
  readonly includeLabFilter?: boolean;
}) {
  const labsQuery = useQuery({
    queryKey: filmLinkQueryKeys.labs.list({ page: 0, size: CATALOG_LAB_FILTER_PAGE_SIZE }),
    queryFn: () => searchPublicFilmLabs({ page: 0, size: CATALOG_LAB_FILTER_PAGE_SIZE }),
    enabled: activeTab === 'catalog' && includeLabFilter,
    staleTime: SIGNED_URL_STALE_TIME_MS,
  });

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

  return { labsQuery, listingsQuery };
}
