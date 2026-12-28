import {
  type InfiniteData,
  type QueryClient,
  useInfiniteQuery,
  useMutation,
  useQuery,
  useQueryClient,
} from '@tanstack/react-query';
import { useRef } from 'react';
import {
  filmLinkApi,
  filmLinkQueryKeys,
  type NotificationItemResponse,
  ORDER_STALE_TIME_MS,
  type UnreadNotificationCountResponse,
} from '@/shared/api';
import { authStore } from '@/shared/domain';
import { ApiError, createNetworkProblem, isNetworkOnline, useStore } from '@/shared/lib';
import { useRefreshOnFocus } from './useRefreshOnFocus';
import { useScreenIsFocused } from './useScreenIsFocused';

export const NOTIFICATION_REFETCH_INTERVAL_MS = 60_000;

type NotificationPageData = {
  readonly content: readonly NotificationItemResponse[];
  readonly page: number;
  readonly size: number;
  readonly totalElements: number;
  readonly totalPages: number;
  readonly hasNext: boolean;
};

type NotificationSnapshots = {
  readonly listSnapshots: readonly [readonly unknown[], unknown][];
  readonly unreadSnapshot: UnreadNotificationCountResponse | undefined;
};

function isNotificationInfiniteData(value: unknown): value is InfiniteData<NotificationPageData> {
  return Boolean(
    value &&
      typeof value === 'object' &&
      Array.isArray((value as InfiniteData<NotificationPageData>).pages),
  );
}

function isUnreadOnlyQueryKey(queryKey: readonly unknown[]): boolean {
  const params = queryKey[2];
  return Boolean(
    params &&
      typeof params === 'object' &&
      (params as { unreadOnly?: boolean }).unreadOnly === true,
  );
}

export function patchNotificationsMarkRead(
  queryClient: QueryClient,
  notificationId: number,
  readAtIso = new Date().toISOString(),
): NotificationSnapshots & { readonly didMarkUnread: boolean } {
  const listSnapshots = queryClient.getQueriesData({ queryKey: ['notifications', 'list'] });
  const unreadKey = filmLinkQueryKeys.notifications.unreadCount();
  const unreadSnapshot = queryClient.getQueryData<UnreadNotificationCountResponse>(unreadKey);

  let didMarkUnread = false;
  for (const [, data] of listSnapshots) {
    if (!isNotificationInfiniteData(data)) {
      continue;
    }
    for (const page of data.pages) {
      const target = page.content.find((item) => item.id === notificationId);
      if (target && !target.read) {
        didMarkUnread = true;
      }
    }
  }

  for (const [queryKey, data] of listSnapshots) {
    if (!isNotificationInfiniteData(data)) {
      continue;
    }
    const unreadOnly = isUnreadOnlyQueryKey(queryKey);
    const nextPages = data.pages.map((page) => {
      if (unreadOnly) {
        const nextContent = page.content.filter((item) => item.id !== notificationId);
        if (nextContent.length === page.content.length) {
          return page;
        }
        return {
          ...page,
          content: nextContent,
          totalElements: Math.max(0, page.totalElements - 1),
        };
      }
      let changed = false;
      const nextContent = page.content.map((item) => {
        if (item.id !== notificationId || item.read) {
          return item;
        }
        changed = true;
        return { ...item, read: true, readAt: item.readAt ?? readAtIso };
      });
      return changed ? { ...page, content: nextContent } : page;
    });
    queryClient.setQueryData(queryKey, { ...data, pages: nextPages });
  }

  if (didMarkUnread && unreadSnapshot) {
    queryClient.setQueryData<UnreadNotificationCountResponse>(unreadKey, {
      count: Math.max(0, unreadSnapshot.count - 1),
    });
  }

  return { listSnapshots, unreadSnapshot, didMarkUnread };
}

export function patchNotificationsMarkAllRead(
  queryClient: QueryClient,
  readAtIso = new Date().toISOString(),
): NotificationSnapshots {
  const listSnapshots = queryClient.getQueriesData({ queryKey: ['notifications', 'list'] });
  const unreadKey = filmLinkQueryKeys.notifications.unreadCount();
  const unreadSnapshot = queryClient.getQueryData<UnreadNotificationCountResponse>(unreadKey);

  queryClient.setQueryData<UnreadNotificationCountResponse>(unreadKey, { count: 0 });

  for (const [queryKey, data] of listSnapshots) {
    if (!isNotificationInfiniteData(data)) {
      continue;
    }
    const unreadOnly = isUnreadOnlyQueryKey(queryKey);
    const nextPages = data.pages.map((page) =>
      unreadOnly
        ? { ...page, content: [], totalElements: 0, totalPages: 0, hasNext: false }
        : {
            ...page,
            content: page.content.map((item) =>
              item.read ? item : { ...item, read: true, readAt: item.readAt ?? readAtIso },
            ),
          },
    );
    queryClient.setQueryData(queryKey, { ...data, pages: nextPages });
  }

  return { listSnapshots, unreadSnapshot };
}

export function restoreNotificationSnapshots(
  queryClient: QueryClient,
  snapshots: NotificationSnapshots,
): void {
  for (const [queryKey, data] of snapshots.listSnapshots) {
    queryClient.setQueryData(queryKey, data);
  }
  const unreadKey = filmLinkQueryKeys.notifications.unreadCount();
  if (snapshots.unreadSnapshot !== undefined) {
    queryClient.setQueryData(unreadKey, snapshots.unreadSnapshot);
  }
}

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
  const inFlightReadRef = useRef(new Map<number, Promise<NotificationItemResponse>>());
  const inFlightSnapshotsRef = useRef(new Map<number, NotificationSnapshots | null>());

  const invalidateNotifications = () => {
    void queryClient.invalidateQueries({ queryKey: filmLinkQueryKeys.notifications.all });
  };

  const markReadMutation = useMutation({
    mutationFn: (notificationId: number) => {
      if (!isNetworkOnline()) {
        throw new ApiError(
          createNetworkProblem('Không có kết nối mạng. Không thể cập nhật trạng thái thông báo.'),
          'offline',
        );
      }
      const existing = inFlightReadRef.current.get(notificationId);
      if (existing) {
        return existing;
      }
      const promise = filmLinkApi.markNotificationRead(notificationId).finally(() => {
        inFlightReadRef.current.delete(notificationId);
      });
      inFlightReadRef.current.set(notificationId, promise);
      return promise;
    },
    onMutate: async (notificationId) => {
      if (inFlightSnapshotsRef.current.has(notificationId)) {
        return null;
      }
      inFlightSnapshotsRef.current.set(notificationId, null);
      await queryClient.cancelQueries({ queryKey: filmLinkQueryKeys.notifications.all });
      const snapshot = patchNotificationsMarkRead(queryClient, notificationId);
      inFlightSnapshotsRef.current.set(notificationId, snapshot);
      return snapshot;
    },
    onError: (_error, notificationId, context) => {
      const snapshot = context ?? inFlightSnapshotsRef.current.get(notificationId);
      if (snapshot) {
        restoreNotificationSnapshots(queryClient, snapshot);
      }
    },
    onSettled: (_data, _error, notificationId) => {
      inFlightSnapshotsRef.current.delete(notificationId);
    },
    onSuccess: invalidateNotifications,
  });

  const markAllReadMutation = useMutation({
    mutationFn: () => {
      if (!isNetworkOnline()) {
        throw new ApiError(
          createNetworkProblem('Không có kết nối mạng. Không thể cập nhật trạng thái thông báo.'),
          'offline',
        );
      }
      return filmLinkApi.markAllNotificationsRead();
    },
    onMutate: async () => {
      await queryClient.cancelQueries({ queryKey: filmLinkQueryKeys.notifications.all });
      return patchNotificationsMarkAllRead(queryClient);
    },
    onError: (_error, _vars, context) => {
      if (context) {
        restoreNotificationSnapshots(queryClient, context);
      }
    },
    onSuccess: invalidateNotifications,
  });

  return {
    markReadMutation,
    markAllReadMutation,
  };
}
