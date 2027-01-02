import { router } from 'expo-router';
import {
  ORDER_STALE_TIME_MS,
  type PublicFilmLabSummaryResponse,
  type ServiceOrderSummaryResponse,
} from '@/shared/api';
import { authStore, checkRoleCapabilities, Role } from '@/shared/domain';
import { useRefreshOnFocus, useScreenIsFocused } from '@/shared/hooks';
import { useStore } from '@/shared/lib';
import {
  Alert,
  Button,
  Card,
  HStack,
  Icon,
  Screen,
  SkeletonListPlaceholder,
  Text,
  VStack,
} from '@/shared/ui';
import { extractFirstName, mapHomeApiError, summarizeDashboardOrders } from '../model/home';
import { useHomeDashboardQueries } from '../queries/useHomeDashboardQueries';
import { HomeMustChangePasswordBanner, HomeRecentArchiveStrip } from './HomeArchiveStrip';
import {
  HomeActiveOrderCard,
  HomeFeaturedLabCard,
  HomeHeroCard,
  HomeOrderMetricsRow,
  HomeProcessChipsRow,
} from './HomeSections';

function HomeOrderSlot({
  isOrdersLoading,
  isLabsLoading,
  primaryActiveOrder,
}: {
  readonly isOrdersLoading: boolean;
  readonly isLabsLoading: boolean;
  readonly primaryActiveOrder: ServiceOrderSummaryResponse | null;
}) {
  if (isOrdersLoading) {
    return (
      <SkeletonListPlaceholder
        testID={!isLabsLoading ? 'home.loading' : undefined}
        variant="card"
        count={1}
      />
    );
  }
  if (primaryActiveOrder) {
    return <HomeActiveOrderCard order={primaryActiveOrder} />;
  }
  return null;
}

function HomeLabsSection({
  labs,
  isLoading,
  isError,
  onQuickBook,
}: {
  readonly labs: readonly PublicFilmLabSummaryResponse[];
  readonly isLoading: boolean;
  readonly isError: boolean;
  readonly onQuickBook: (labId: number) => void;
}) {
  if (isLoading) {
    return <SkeletonListPlaceholder testID="home.loading" variant="card" count={2} />;
  }
  if (!isError && labs.length === 0) {
    return (
      <Card tone="muted">
        <Text variant="secondary" tone="muted">
          Hiện chưa có Phòng Lab đối tác khả dụng.
        </Text>
      </Card>
    );
  }
  return (
    <>
      {labs.map((lab) => (
        <HomeFeaturedLabCard key={lab.id} lab={lab} onQuickBook={onQuickBook} />
      ))}
    </>
  );
}

export function HomeScreen() {
  const user = useStore(authStore, (state) => state.user);
  const isAuthenticated = useStore(authStore, (state) => state.isAuthenticated);
  const isFocused = useScreenIsFocused();
  const { labsQuery, ordersQuery, recentArchiveQuery } = useHomeDashboardQueries(
    isAuthenticated,
    isFocused,
  );

  const handleRefresh = () => {
    void labsQuery.refetch();
    if (isAuthenticated) {
      void ordersQuery.refetch();
      void recentArchiveQuery.refetch();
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
      if (isAuthenticated && recentArchiveQuery.isStale) {
        void recentArchiveQuery.refetch();
      }
    },
    { minIntervalMs: ORDER_STALE_TIME_MS },
  );

  const labs = labsQuery.data?.content ?? [];
  const orders = ordersQuery.data?.pages[0]?.content ?? [];
  const recentRolls = recentArchiveQuery.data?.content ?? [];
  const { isExpert } = checkRoleCapabilities(user?.role ?? Role.PHOTOGRAPHER);
  const firstName = extractFirstName(user?.fullName);
  const { activeOrdersCount, completedOrdersCount, primaryActiveOrder } =
    summarizeDashboardOrders(orders);

  const isOrdersLoading = isAuthenticated && ordersQuery.isLoading;
  const isLabsLoading = labsQuery.isLoading;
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
      refreshing={
        labsQuery.isRefetching ||
        (isAuthenticated && (ordersQuery.isRefetching || recentArchiveQuery.isRefetching))
      }
      onRefresh={handleRefresh}
    >
      <VStack gap="md" className="pt-2">
        <HomeMustChangePasswordBanner visible={user?.mustChangePassword === true} />
        <HomeHeroCard firstName={firstName} isExpert={isExpert} />
        <Button
          testID="home.open-recommendations"
          label="AI Gợi ý Lab phù hợp"
          size="sm"
          variant="secondary"
          icon={<Icon name="sparkles-outline" size="xs" tone="brand" />}
          onPress={() =>
            router.push({
              pathname: '/(tabs)/services',
              params: { recommendations: String(Date.now()) },
            })
          }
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

        <HomeOrderSlot
          isOrdersLoading={isOrdersLoading}
          isLabsLoading={isLabsLoading}
          primaryActiveOrder={primaryActiveOrder}
        />

        {isAuthenticated ? (
          <HomeRecentArchiveStrip
            rolls={recentRolls}
            isLoading={recentArchiveQuery.isLoading && !recentArchiveQuery.data}
          />
        ) : null}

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

        <HomeLabsSection
          labs={labs}
          isLoading={isLabsLoading}
          isError={labsQuery.isError}
          onQuickBook={handleQuickBookLab}
        />
      </VStack>
    </Screen>
  );
}
