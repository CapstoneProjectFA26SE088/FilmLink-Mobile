import { router } from 'expo-router';
import { ORDER_STALE_TIME_MS } from '@/shared/api';
import { authStore, checkRoleCapabilities, Role } from '@/shared/domain';
import { useRefreshOnFocus, useScreenIsFocused, useUnreadNotificationsCount } from '@/shared/hooks';
import { useStore } from '@/shared/lib';
import { Alert, Button, Card, HStack, Screen, Text, VStack } from '@/shared/ui';
import { extractFirstName, mapHomeApiError, summarizeDashboardOrders } from '../model/home';
import { useHomeDashboardQueries } from '../queries/useHomeDashboardQueries';
import {
  HomeActiveOrderCard,
  HomeFeaturedLabCard,
  HomeHeroCard,
  HomeOrderMetricsRow,
  HomeProcessChipsRow,
} from './HomeSections';

export function HomeScreen() {
  const user = useStore(authStore, (state) => state.user);
  const isAuthenticated = useStore(authStore, (state) => state.isAuthenticated);
  const isFocused = useScreenIsFocused();
  const { labsQuery, ordersQuery } = useHomeDashboardQueries(isAuthenticated, isFocused);
  const { unreadCount } = useUnreadNotificationsCount();

  const handleRefresh = () => {
    void labsQuery.refetch();
    if (isAuthenticated) {
      void ordersQuery.refetch();
    }
  };

  useRefreshOnFocus(
    () => {
      if (labsQuery.isStale) {
        void labsQuery.refetch();
      }
      if (isAuthenticated && ordersQuery.isStale) {
        void ordersQuery.refetch();
      }
    },
    { minIntervalMs: ORDER_STALE_TIME_MS },
  );

  const labs = labsQuery.data?.content ?? [];
  const orders = ordersQuery.data?.pages[0]?.content ?? [];
  const { isExpert } = checkRoleCapabilities(user?.role ?? Role.PHOTOGRAPHER);
  const firstName = extractFirstName(user?.fullName);
  const { activeOrdersCount, completedOrdersCount, primaryActiveOrder } =
    summarizeDashboardOrders(orders);

  const isLoading = labsQuery.isLoading || (isAuthenticated && ordersQuery.isLoading);
  const activeError = labsQuery.error ?? ordersQuery.error;

  const handleQuickBookLab = (labId: number) => {
    router.push({ pathname: '/(tabs)/services', params: { tab: 'booking', labId: String(labId) } });
  };

  const handleRetry = () => {
    if (labsQuery.isError) {
      void labsQuery.refetch();
    }
    if (isAuthenticated && ordersQuery.isError) {
      void ordersQuery.refetch();
    }
  };

  return (
    <Screen
      testID="home.screen"
      scroll
      edges="top"
      refreshing={labsQuery.isRefetching || (isAuthenticated && ordersQuery.isRefetching)}
      onRefresh={handleRefresh}
    >
      <VStack gap="md" className="pt-2">
        <HomeHeroCard
          firstName={firstName}
          isExpert={isExpert}
          unreadCount={unreadCount}
          onOpenNotifications={() => router.push('/notifications')}
        />
        <HomeProcessChipsRow />
        <HomeOrderMetricsRow
          activeOrdersCount={activeOrdersCount}
          completedOrdersCount={completedOrdersCount}
        />

        {activeError ? (
          <VStack gap="sm">
            <Alert testID="home.error" tone="danger" message={mapHomeApiError(activeError)} />
            <Button
              testID="home.retry"
              label="Thử lại"
              variant="outline"
              size="sm"
              onPress={handleRetry}
            />
          </VStack>
        ) : null}

        {isLoading ? (
          <Card testID="home.loading" tone="muted">
            <Text variant="secondary" tone="muted">
              Đang tải Phòng Lab và đơn hàng mới nhất...
            </Text>
          </Card>
        ) : null}

        {primaryActiveOrder ? <HomeActiveOrderCard order={primaryActiveOrder} /> : null}

        <HStack justify="between" align="center" gap="xs" className="flex-wrap pt-1">
          <Text variant="section" className="min-w-0 shrink">
            Phòng Lab xác minh ({labs.length})
          </Text>
          <Button
            testID="home.open-services"
            label="Xem tất cả"
            variant="ghost"
            size="sm"
            onPress={() => router.push('/(tabs)/services')}
          />
        </HStack>

        {!isLoading && !labsQuery.isError && labs.length === 0 ? (
          <Card tone="muted">
            <Text variant="secondary" tone="muted">
              Hiện chưa có Phòng Lab đối tác khả dụng.
            </Text>
          </Card>
        ) : null}

        {labs.map((lab) => (
          <HomeFeaturedLabCard key={lab.id} lab={lab} onQuickBook={handleQuickBookLab} />
        ))}
      </VStack>
    </Screen>
  );
}
