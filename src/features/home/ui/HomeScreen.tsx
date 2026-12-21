import { useQuery } from '@tanstack/react-query';
import { router } from 'expo-router';
import {
  filmLinkApi,
  filmLinkQueryKeys,
  getOrderListRefetchInterval,
  ORDER_STALE_TIME_MS,
  type PublicFilmLabSummaryResponse,
  type ServiceOrderSummaryResponse,
  SIGNED_URL_STALE_TIME_MS,
} from '@/shared/api';
import {
  authStore,
  buildOrderHeadline,
  buildOrderJourney,
  checkRoleCapabilities,
  isOrderHalted,
  Role,
  SERVICE_ORDER_STATUS_LABELS,
  ServiceOrderType,
} from '@/shared/domain';
import { useRefreshOnFocus, useUnreadNotificationsCount } from '@/shared/hooks';
import { formatVnd, useStore } from '@/shared/lib';
import { filmProcessColors } from '@/shared/theme';
import {
  Alert,
  Badge,
  BrandMark,
  Button,
  Card,
  HStack,
  Icon,
  IconButton,
  MiniFilmStrip,
  ProcessChip,
  Screen,
  Text,
  VStack,
} from '@/shared/ui';
import { extractFirstName, mapHomeApiError, summarizeDashboardOrders } from '../model/home';

const POPULAR_PROCESS_CHIPS = [
  { key: 'C41', label: 'C-41', color: filmProcessColors.C41 },
  { key: 'BW', label: 'B&W', color: filmProcessColors.BW },
  { key: 'E6', label: 'E-6', color: filmProcessColors.E6 },
  { key: 'ECN2', label: 'ECN-2', color: filmProcessColors.ECN2 },
] as const;

function HomeHeroCard({
  firstName,
  isExpert,
  unreadCount,
  onOpenNotifications,
}: {
  readonly firstName: string;
  readonly isExpert: boolean;
  readonly unreadCount: number;
  readonly onOpenNotifications: () => void;
}) {
  return (
    <Card tone="hero" testID="home.hero">
      <VStack gap="sm">
        <HStack justify="between" align="center" gap="xs">
          <HStack gap="sm" align="center" className="min-w-0 flex-1">
            <BrandMark testID="home.brand-mark" size="sm" variant="tile" />
            <VStack gap="none" className="min-w-0 flex-1">
              <Text variant="title" numberOfLines={1}>
                Chào {firstName}
              </Text>
              <Text variant="caption" tone="muted">
                Sổ ảnh phim FilmLink
              </Text>
            </VStack>
          </HStack>
          <IconButton
            testID="home.open-notifications"
            icon="notifications-outline"
            badgeCount={unreadCount}
            accessibilityLabel={
              unreadCount > 0 ? `Mở thông báo, ${unreadCount} chưa đọc` : 'Mở thông báo'
            }
            onPress={onOpenNotifications}
          />
        </HStack>

        <HStack justify="between" align="center" gap="xs" className="flex-wrap">
          <Badge
            label={isExpert ? 'Chuyên gia Nhiếp ảnh' : 'Nhiếp ảnh gia'}
            tone={isExpert ? 'brand' : 'neutral'}
            icon={
              <Icon
                name={isExpert ? 'sparkles' : 'camera-outline'}
                size="xs"
                tone={isExpert ? 'brand' : 'secondary'}
              />
            }
          />
          {!isExpert ? (
            <Button
              testID="home.open-upgrade"
              label="Nâng cấp Chuyên gia"
              variant="link"
              size="sm"
              underline
              className="px-0"
              onPress={() => router.push('/(modals)/expert-upgrade')}
            />
          ) : null}
        </HStack>

        <HStack gap="sm">
          <Button
            testID="home.open-community"
            label="Cộng đồng"
            variant="outline"
            size="sm"
            className="flex-1"
            icon={<Icon name="people-outline" size="xs" tone="default" />}
            onPress={() => router.push('/(tabs)/community')}
          />
          <Button
            testID="home.open-ai"
            label="Trợ lý AI"
            variant="secondary"
            size="sm"
            className="flex-1"
            icon={<Icon name="sparkles" size="xs" tone="brand" />}
            onPress={() => router.push('/(tabs)/ai')}
          />
        </HStack>
        {isExpert ? (
          <Button
            testID="home.open-expert"
            label="Expert Studio"
            variant="outline"
            size="sm"
            icon={<Icon name="calendar-outline" size="xs" tone="default" />}
            onPress={() => router.push('/(tabs)/expert')}
          />
        ) : null}
      </VStack>
    </Card>
  );
}

function HomeProcessChipsRow() {
  return (
    <VStack gap="xs">
      <Text variant="caption" tone="muted">
        Quy trình tráng phổ biến
      </Text>
      <HStack gap="xs" className="flex-wrap">
        {POPULAR_PROCESS_CHIPS.map((chip) => (
          <ProcessChip
            key={chip.key}
            testID={`home.process.${chip.key.toLowerCase()}`}
            label={chip.label}
            color={chip.color}
            onPress={() => router.push('/(tabs)/services')}
          />
        ))}
      </HStack>
    </VStack>
  );
}

function HomeOrderMetricsRow({
  activeOrdersCount,
  completedOrdersCount,
}: {
  readonly activeOrdersCount: number;
  readonly completedOrdersCount: number;
}) {
  return (
    <HStack gap="sm">
      <Card className="flex-1 min-w-0">
        <VStack gap="xs">
          <HStack justify="between" align="center" gap="xs">
            <Text variant="caption" tone="muted" className="min-w-0 shrink">
              Đơn đang xử lý
            </Text>
            <Icon name="time-outline" size="xs" tone="brand" />
          </HStack>
          <Text variant="title" tone="brand" tabularNums>
            {activeOrdersCount}
          </Text>
        </VStack>
      </Card>
      <Card className="flex-1 min-w-0">
        <VStack gap="xs">
          <HStack justify="between" align="center" gap="xs">
            <Text variant="caption" tone="muted" className="min-w-0 shrink">
              Lưu trữ số trọn đời
            </Text>
            <Icon name="cloud-done-outline" size="xs" tone="success" />
          </HStack>
          <Text variant="title" tone="success" tabularNums>
            {completedOrdersCount}
          </Text>
        </VStack>
      </Card>
    </HStack>
  );
}

function formatActiveOrderSummary(order: ServiceOrderSummaryResponse): string {
  if (order.orderType === ServiceOrderType.AI_PREVIEW_PRINT || order.rollCount === 0) {
    return order.printLineCount > 0
      ? `Đơn in ảnh từ Dương bản AI · ${order.printLineCount} hạng mục in`
      : 'Đơn in ảnh từ Dương bản AI';
  }
  return `${order.rollCount} cuộn phim`;
}

function HomeActiveOrderCard({ order }: { readonly order: ServiceOrderSummaryResponse }) {
  const displayAmount = order.finalTotalVnd ?? order.estimatedTotalVnd;
  const journey = buildOrderJourney({ status: order.status, createdAt: order.createdAt });
  const headline = buildOrderHeadline({
    status: order.status,
    expectedReturnAt: order.expectedReturnAt,
    promisedReturnAt: order.promisedReturnAt,
  });

  return (
    <Card tone={headline.isOverdue ? 'warning' : 'elevated'}>
      <VStack gap="sm">
        <HStack justify="between" align="center" gap="xs" className="flex-wrap">
          <HStack gap="xs" align="center" className="min-w-0 shrink">
            <Icon name="sync-outline" size="sm" tone="brand" />
            <Text variant="secondary" tone="brand" mono className="min-w-0 shrink">
              {order.orderCode}
            </Text>
          </HStack>
          <Badge
            label={headline.isOverdue ? 'Quá hạn' : SERVICE_ORDER_STATUS_LABELS[order.status]}
            tone={headline.isOverdue ? 'danger' : 'info'}
          />
        </HStack>
        <VStack gap="none">
          <Text variant="heading" numberOfLines={1}>
            {headline.title}
          </Text>
          <Text variant="caption" tone="muted">
            {order.labName ?? 'Phòng Lab đối tác'}
          </Text>
        </VStack>
        <MiniFilmStrip
          testID="home.active-order.strip"
          steps={journey}
          halted={isOrderHalted(order.status)}
        />
        <HStack justify="between" align="center" gap="xs" className="flex-wrap">
          <Text variant="caption" tone="secondary" className="min-w-0 shrink">
            {formatActiveOrderSummary(order)}
          </Text>
          <Text variant="secondary" tone="brand" tabularNums>
            {formatVnd(displayAmount)}
          </Text>
        </HStack>
        <Button
          testID="home.open-orders"
          label="Theo dõi tiến độ"
          variant="outline"
          size="sm"
          onPress={() => router.push('/(tabs)/orders')}
        />
      </VStack>
    </Card>
  );
}

function HomeFeaturedLabCard({
  lab,
  onQuickBook,
}: {
  readonly lab: PublicFilmLabSummaryResponse;
  readonly onQuickBook: (labId: number) => void;
}) {
  return (
    <Card>
      <VStack gap="xs">
        <HStack justify="between" align="center" gap="xs">
          <HStack gap="xs" align="center" className="flex-1 min-w-0 pr-2">
            <Text variant="heading" className="min-w-0 shrink">
              {lab.labName}
            </Text>
            <Icon name="checkmark-circle" size="xs" tone="brand" />
          </HStack>
          {lab.distanceKm != null ? (
            <Badge label={`${lab.distanceKm.toFixed(1)} km`} tone="info" />
          ) : null}
        </HStack>
        <Text variant="caption" tone="secondary">
          {lab.district}, {lab.province}
        </Text>
        <HStack justify="between" align="center" gap="xs" className="flex-wrap pt-2">
          <Text variant="secondary" tone="brand" tabularNums className="min-w-0 shrink">
            Từ {formatVnd(lab.minPriceVnd)}
          </Text>
          <Button
            testID={`home.book.${lab.id}`}
            label="Đặt nhanh"
            variant="primary"
            size="sm"
            onPress={() => onQuickBook(lab.id)}
          />
        </HStack>
      </VStack>
    </Card>
  );
}

export function HomeScreen() {
  const user = useStore(authStore, (state) => state.user);
  const isAuthenticated = useStore(authStore, (state) => state.isAuthenticated);

  const labsQuery = useQuery({
    queryKey: filmLinkQueryKeys.labs.list({ size: 3 }),
    queryFn: () => filmLinkApi.searchPublicFilmLabs({ size: 3 }),
    staleTime: SIGNED_URL_STALE_TIME_MS,
  });

  const { unreadCount } = useUnreadNotificationsCount();

  const ordersQuery = useQuery({
    queryKey: filmLinkQueryKeys.orders.list({ size: 20 }),
    queryFn: () => filmLinkApi.fetchServiceOrders({ size: 20 }),
    enabled: isAuthenticated,
    staleTime: ORDER_STALE_TIME_MS,
    refetchInterval: (query) => getOrderListRefetchInterval(query.state.data?.content),
    refetchIntervalInBackground: false,
  });

  const handleRefresh = () => {
    void labsQuery.refetch();
    if (isAuthenticated) {
      void ordersQuery.refetch();
    }
  };

  useRefreshOnFocus(handleRefresh);

  const labs = labsQuery.data?.content ?? [];
  const orders = ordersQuery.data?.content ?? [];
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
