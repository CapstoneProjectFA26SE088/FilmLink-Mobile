import { useInfiniteQuery, useQuery } from '@tanstack/react-query';
import {
  filmLinkApi,
  filmLinkQueryKeys,
  getOrderListRefetchInterval,
  ORDER_STALE_TIME_MS,
  ORDERS_LIST_PAGE_SIZE,
  SIGNED_URL_STALE_TIME_MS,
} from '@/shared/api';

export const HOME_FEATURED_LABS_LIMIT = 3;
export const HOME_DASHBOARD_ORDERS_LIMIT = ORDERS_LIST_PAGE_SIZE;
export const HOME_RECENT_ARCHIVE_LIMIT = 4;

export function useHomeDashboardQueries(isAuthenticated: boolean, isFocused = true) {
  const labsQuery = useQuery({
    queryKey: filmLinkQueryKeys.labs.list({ size: HOME_FEATURED_LABS_LIMIT }),
    queryFn: () => filmLinkApi.searchPublicFilmLabs({ size: HOME_FEATURED_LABS_LIMIT }),
    staleTime: SIGNED_URL_STALE_TIME_MS,
  });

  const ordersQuery = useInfiniteQuery({
    queryKey: filmLinkQueryKeys.orders.infinite({ size: HOME_DASHBOARD_ORDERS_LIMIT }),
    initialPageParam: 0,
    queryFn: ({ pageParam }) =>
      filmLinkApi.fetchServiceOrders({ page: pageParam, size: HOME_DASHBOARD_ORDERS_LIMIT }),
    getNextPageParam: (lastPage) => (lastPage.hasNext ? lastPage.page + 1 : undefined),
    enabled: isAuthenticated,
    staleTime: ORDER_STALE_TIME_MS,
    refetchInterval: (query) =>
      isFocused
        ? getOrderListRefetchInterval(query.state.data?.pages.flatMap((page) => page.content))
        : false,
    refetchIntervalInBackground: false,
  });

  const recentArchiveQuery = useQuery({
    queryKey: filmLinkQueryKeys.archive.list({ page: 0, size: HOME_RECENT_ARCHIVE_LIMIT }),
    queryFn: () => filmLinkApi.fetchFilmArchive({ page: 0, size: HOME_RECENT_ARCHIVE_LIMIT }),
    enabled: isAuthenticated,
    staleTime: SIGNED_URL_STALE_TIME_MS,
  });

  return { labsQuery, ordersQuery, recentArchiveQuery };
}
