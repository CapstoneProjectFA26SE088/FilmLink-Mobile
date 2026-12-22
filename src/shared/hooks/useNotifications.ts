import { useInfiniteQuery, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { filmLinkApi, filmLinkQueryKeys, ORDER_STALE_TIME_MS } from '@/shared/api';
import { authStore } from '@/shared/domain';
import { useStore } from '@/shared/lib';
import { useRefreshOnFocus } from './useRefreshOnFocus';
import { useScreenIsFocused } from './useScreenIsFocused';

export const NOTIFICATION_REFETCH_INTERVAL_MS = 60_000;

export function useUnreadNotificationsCount() {
  const isAuthenticated = useStore(authStore, (state) => state.isAuthenticated);
  const isFocused = useScreenIsFocused();
  const query = useQuery({
    queryKey: filmLinkQueryKeys.notifications.unreadCount(),
    queryFn: () => filmLinkApi.fetchUnreadNotificationCount(),
    enabled: isAuthenticated,
    staleTime: ORDER_STALE_TIME_MS,
    refetchInterval: isAuthenticated && isFocused ? NOTIFICATION_REFETCH_INTERVAL_MS : false,
    refetchIntervalInBackground: false,
  });

  useRefreshOnFocus(
    () => {
      if (isAuthenticated && query.isStale) {
        void query.refetch();
      }
    },
    { minIntervalMs: ORDER_STALE_TIME_MS },
  );

  return {
    unreadCount: isAuthenticated ? (query.data?.count ?? 0) : 0,
    query,
  };
}

export function useNotificationsInbox(unreadOnly: boolean) {
  const isAuthenticated = useStore(authStore, (state) => state.isAuthenticated);
  const query = useInfiniteQuery({
    queryKey: filmLinkQueryKeys.notifications.list({ unreadOnly, size: 20 }),
    queryFn: ({ pageParam }) =>
      filmLinkApi.fetchNotifications({ page: pageParam, size: 20, unreadOnly }),
    initialPageParam: 0,
    getNextPageParam: (lastPage) => (lastPage.hasNext ? lastPage.page + 1 : undefined),
    enabled: isAuthenticated,
    staleTime: ORDER_STALE_TIME_MS,
  });

  useRefreshOnFocus(
    () => {
      if (isAuthenticated && query.isStale) {
        void query.refetch();
      }
    },
    { minIntervalMs: ORDER_STALE_TIME_MS },
  );

  return query;
}

export function useNotificationActions() {
  const queryClient = useQueryClient();

  const invalidateNotifications = () => {
    void queryClient.invalidateQueries({ queryKey: filmLinkQueryKeys.notifications.all });
  };

  const markReadMutation = useMutation({
    mutationFn: (notificationId: number) => filmLinkApi.markNotificationRead(notificationId),
    onSuccess: invalidateNotifications,
  });

  const markAllReadMutation = useMutation({
    mutationFn: () => filmLinkApi.markAllNotificationsRead(),
    onSuccess: invalidateNotifications,
  });

  return {
    markReadMutation,
    markAllReadMutation,
  };
}
