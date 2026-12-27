import { useInfiniteQuery } from '@tanstack/react-query';
import {
  filmLinkApi,
  filmLinkQueryKeys,
  getOrderListRefetchInterval,
  ORDER_STALE_TIME_MS,
  ORDERS_LIST_PAGE_SIZE,
  SIGNED_URL_STALE_TIME_MS,
} from '@/shared/api';
import { flattenPages } from '../model/orders';

export const ORDERS_PAGE_SIZE = ORDERS_LIST_PAGE_SIZE;

export function useOrdersListQuery(
  isAuthenticated: boolean,
  isFocused = true,
  archiveEnabled = true,
) {
  const ordersQuery = useInfiniteQuery({
    queryKey: filmLinkQueryKeys.orders.infinite({ size: ORDERS_PAGE_SIZE }),
    initialPageParam: 0,
    queryFn: ({ pageParam }) =>
      filmLinkApi.fetchServiceOrders({ page: pageParam, size: ORDERS_PAGE_SIZE }),
    getNextPageParam: (lastPage) => (lastPage.hasNext ? lastPage.page + 1 : undefined),
    enabled: isAuthenticated,
    staleTime: ORDER_STALE_TIME_MS,
    refetchInterval: (query) =>
      isFocused ? getOrderListRefetchInterval(flattenPages(query.state.data?.pages)) : false,
    refetchIntervalInBackground: false,
  });

  const archiveQuery = useInfiniteQuery({
    queryKey: filmLinkQueryKeys.archive.infinite({ size: ORDERS_PAGE_SIZE }),
    initialPageParam: 0,
    queryFn: ({ pageParam }) =>
      filmLinkApi.fetchFilmArchive({ page: pageParam, size: ORDERS_PAGE_SIZE }),
    getNextPageParam: (lastPage) => (lastPage.hasNext ? lastPage.page + 1 : undefined),
    enabled: isAuthenticated && archiveEnabled,
    staleTime: SIGNED_URL_STALE_TIME_MS,
  });

  return { ordersQuery, archiveQuery };
}
