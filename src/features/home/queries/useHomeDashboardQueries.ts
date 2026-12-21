import { useQuery } from '@tanstack/react-query';
import {
  filmLinkApi,
  filmLinkQueryKeys,
  getOrderListRefetchInterval,
  ORDER_STALE_TIME_MS,
  SIGNED_URL_STALE_TIME_MS,
} from '@/shared/api';

export const HOME_FEATURED_LABS_LIMIT = 3;
export const HOME_DASHBOARD_ORDERS_LIMIT = 20;

export function useHomeDashboardQueries(isAuthenticated: boolean) {
  const labsQuery = useQuery({
    queryKey: filmLinkQueryKeys.labs.list({ size: HOME_FEATURED_LABS_LIMIT }),
    queryFn: () => filmLinkApi.searchPublicFilmLabs({ size: HOME_FEATURED_LABS_LIMIT }),
    staleTime: SIGNED_URL_STALE_TIME_MS,
  });

  const ordersQuery = useQuery({
    queryKey: filmLinkQueryKeys.orders.list({ size: HOME_DASHBOARD_ORDERS_LIMIT }),
    queryFn: () => filmLinkApi.fetchServiceOrders({ size: HOME_DASHBOARD_ORDERS_LIMIT }),
    enabled: isAuthenticated,
    staleTime: ORDER_STALE_TIME_MS,
    refetchInterval: (query) => getOrderListRefetchInterval(query.state.data?.content),
    refetchIntervalInBackground: false,
  });

  return { labsQuery, ordersQuery };
}
