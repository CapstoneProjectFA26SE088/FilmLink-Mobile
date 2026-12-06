import { router } from 'expo-router';
import { useState } from 'react';
import type { NotificationItemResponse } from '@/shared/api';
import { authStore } from '@/shared/domain';
import {
  useNotificationActions,
  useNotificationsInbox,
  useUnreadNotificationsCount,
} from '@/shared/hooks';
import { formatDateTimeVn, useStore } from '@/shared/lib';
import {
  Alert,
  Badge,
  Button,
  Card,
  EmptyState,
  HStack,
  Icon,
  IconButton,
  Screen,
  SegmentedControl,
  Text,
  VirtualizedScreenList,
  VStack,
} from '@/shared/ui';
import {
  flattenNotificationPages,
  mapNotificationApiError,
  NOTIFICATION_FILTER_OPTIONS,
  NOTIFICATION_TYPE_LABELS,
  type NotificationFilter,
  resolveNotificationRoute,
} from '../model/notifications';

function NotificationCard({
  item,
  onPress,
}: {
  readonly item: NotificationItemResponse;
  readonly onPress: (item: NotificationItemResponse) => void;
}) {
  const typeLabel = NOTIFICATION_TYPE_LABELS[item.type];
  const targetRoute = resolveNotificationRoute(item);

  return (
    <Card
      testID={`notifications.item.${item.id}`}
      tone={item.read ? 'default' : 'brand'}
      accessibilityLabel={item.title}
      onPress={() => onPress(item)}
    >
      <VStack gap="xs">
        <HStack justify="between" align="center" gap="xs" className="flex-wrap">
          <Badge label={typeLabel} tone={item.read ? 'neutral' : 'brand'} />
          <HStack gap="xs" align="center">
            {!item.read ? <Badge label="Mới" tone="warning" /> : null}
            <Text variant="caption" tone="muted">
              {formatDateTimeVn(item.createdAt)}
            </Text>
          </HStack>
        </HStack>
        <Text variant="heading">{item.title}</Text>
        <Text variant="secondary" tone="secondary">
          {item.content}
        </Text>
        {targetRoute ? (
          <HStack gap="xs" align="center">
            <Text variant="caption" tone="brand">
              Mở chi tiết
            </Text>
            <Icon name="chevron-forward" size="xs" tone="brand" />
          </HStack>
        ) : null}
      </VStack>
    </Card>
  );
}

function NotificationsHeader({
  unreadCount,
  filter,
  onFilterChange,
  onMarkAllRead,
  markAllPending,
  actionError,
}: {
  readonly unreadCount: number;
  readonly filter: NotificationFilter;
  readonly onFilterChange: (next: NotificationFilter) => void;
  readonly onMarkAllRead: () => void;
  readonly markAllPending: boolean;
  readonly actionError: string | null;
}) {
  const filterOptions = NOTIFICATION_FILTER_OPTIONS.map((opt) =>
    opt.value === 'unread' && unreadCount > 0 ? { ...opt, count: unreadCount } : opt,
  );

  return (
    <VStack gap="md" className="pt-2 pb-3">
      <HStack justify="between" align="center" gap="sm">
        <HStack gap="sm" align="center" className="min-w-0 flex-1">
          <IconButton
            testID="notifications.back"
            icon="arrow-back"
            accessibilityLabel="Quay lại"
            onPress={() => router.back()}
          />
          <VStack gap="none" className="min-w-0 flex-1">
            <Text variant="title" accessibilityRole="header">
              Thông báo
            </Text>
            <Text variant="caption" tone="muted">
              {unreadCount > 0
                ? `${unreadCount} thông báo chưa đọc`
                : 'Cập nhật đơn phim, ký gửi và hệ thống'}
            </Text>
          </VStack>
        </HStack>
        <Button
          testID="notifications.mark-all"
          label={markAllPending ? 'Đang xử lý...' : 'Đọc tất cả'}
          variant="secondary"
          size="sm"
          disabled={unreadCount === 0 || markAllPending}
          onPress={onMarkAllRead}
        />
      </HStack>

      <SegmentedControl
        testIDPrefix="notifications.filter"
        options={filterOptions}
        value={filter}
        onChange={onFilterChange}
      />

      {actionError ? (
        <Alert testID="notifications.action-error" tone="danger" message={actionError} />
      ) : null}
    </VStack>
  );
}

function NotificationsEmptyView({
  isLoading,
  isError,
  error,
  filter,
  onRetry,
}: {
  readonly isLoading: boolean;
  readonly isError: boolean;
  readonly error: unknown;
  readonly filter: NotificationFilter;
  readonly onRetry: () => void;
}) {
  if (isLoading) {
    return (
      <Card testID="notifications.loading" tone="muted">
        <Text variant="secondary" tone="muted">
          Đang tải thông báo từ máy chủ FilmLink...
        </Text>
      </Card>
    );
  }
  if (isError) {
    return (
      <VStack gap="sm">
        <Alert
          testID="notifications.error"
          tone="danger"
          message={mapNotificationApiError(error)}
        />
        <Button
          testID="notifications.retry"
          label="Thử lại"
          variant="outline"
          size="sm"
          onPress={onRetry}
        />
      </VStack>
    );
  }
  return (
    <EmptyState
      testID="notifications.empty"
      icon={<Icon name="notifications-outline" size="xl" tone="muted" />}
      title={filter === 'unread' ? 'Không còn thông báo chưa đọc' : 'Chưa có thông báo'}
      description={
        filter === 'unread'
          ? 'Bạn đã xem toàn bộ thông báo mới nhất.'
          : 'Các cập nhật về đơn phim, thanh toán và ký gửi sẽ hiển thị tại đây.'
      }
    />
  );
}

function NotificationsFooterView({
  hasNextPage,
  isFetchingNextPage,
  onLoadMore,
}: {
  readonly hasNextPage: boolean;
  readonly isFetchingNextPage: boolean;
  readonly onLoadMore: () => void;
}) {
  if (!hasNextPage) {
    return null;
  }
  return (
    <VStack gap="sm" className="pt-3 pb-4">
      <Button
        testID="notifications.load-more"
        label={isFetchingNextPage ? 'Đang tải thêm...' : 'Xem thêm thông báo'}
        variant="secondary"
        size="sm"
        disabled={isFetchingNextPage}
        onPress={onLoadMore}
      />
    </VStack>
  );
}

export function NotificationsScreen() {
  const isAuthenticated = useStore(authStore, (state) => state.isAuthenticated);
  const [filter, setFilter] = useState<NotificationFilter>('all');
  const [actionError, setActionError] = useState<string | null>(null);

  const { unreadCount, query: unreadQuery } = useUnreadNotificationsCount();
  const inboxQuery = useNotificationsInbox(filter === 'unread');
  const { markReadMutation, markAllReadMutation } = useNotificationActions();

  if (!isAuthenticated) {
    return (
      <Screen testID="notifications.screen" scroll edges="all">
        <VStack gap="md" className="pt-2">
          <HStack gap="sm" align="center">
            <IconButton
              testID="notifications.back"
              icon="arrow-back"
              accessibilityLabel="Quay lại"
              onPress={() => router.back()}
            />
            <Text variant="title" accessibilityRole="header">
              Thông báo
            </Text>
          </HStack>
          <Card testID="notifications.auth-required" tone="brand">
            <VStack gap="sm">
              <Text variant="heading">Đăng nhập để xem thông báo</Text>
              <Text variant="secondary" tone="secondary">
                Theo dõi trạng thái tráng & scan, thanh toán VNPay và cập nhật ký gửi theo tài khoản
                của bạn.
              </Text>
              <Button
                testID="notifications.login"
                label="Đăng nhập ngay"
                variant="primary"
                size="sm"
                onPress={() => router.push('/(auth)/login')}
              />
            </VStack>
          </Card>
        </VStack>
      </Screen>
    );
  }

  const items = flattenNotificationPages(inboxQuery.data?.pages);

  const handleRefresh = () => {
    setActionError(null);
    void unreadQuery.refetch();
    void inboxQuery.refetch();
  };

  const handleMarkAllRead = async () => {
    setActionError(null);
    try {
      await markAllReadMutation.mutateAsync();
    } catch (error) {
      setActionError(mapNotificationApiError(error));
    }
  };

  const handlePressItem = async (item: NotificationItemResponse) => {
    setActionError(null);
    if (!item.read && !markReadMutation.isPending) {
      try {
        await markReadMutation.mutateAsync(item.id);
      } catch (error) {
        setActionError(mapNotificationApiError(error));
      }
    }
    const route = resolveNotificationRoute(item);
    if (route) {
      router.push(route);
    }
  };

  return (
    <VirtualizedScreenList
      testID="notifications.screen"
      edges="all"
      data={items}
      keyExtractor={(item) => String(item.id)}
      renderItem={({ item }) => <NotificationCard item={item} onPress={handlePressItem} />}
      refreshing={inboxQuery.isRefetching && !inboxQuery.isFetchingNextPage}
      onRefresh={handleRefresh}
      extraData={unreadCount}
      ListHeaderComponent={
        <NotificationsHeader
          unreadCount={unreadCount}
          filter={filter}
          onFilterChange={setFilter}
          onMarkAllRead={handleMarkAllRead}
          markAllPending={markAllReadMutation.isPending}
          actionError={actionError}
        />
      }
      ListEmptyComponent={
        <NotificationsEmptyView
          isLoading={inboxQuery.isLoading}
          isError={inboxQuery.isError}
          error={inboxQuery.error}
          filter={filter}
          onRetry={handleRefresh}
        />
      }
      ListFooterComponent={
        <NotificationsFooterView
          hasNextPage={Boolean(inboxQuery.hasNextPage)}
          isFetchingNextPage={inboxQuery.isFetchingNextPage}
          onLoadMore={() => {
            if (inboxQuery.hasNextPage && !inboxQuery.isFetchingNextPage) {
              void inboxQuery.fetchNextPage();
            }
          }}
        />
      }
    />
  );
}
