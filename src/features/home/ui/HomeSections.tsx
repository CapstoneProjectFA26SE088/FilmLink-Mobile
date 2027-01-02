import { router } from 'expo-router';
import { memo } from 'react';
import type { PublicFilmLabSummaryResponse, ServiceOrderSummaryResponse } from '@/shared/api';
import {
  buildOrderHeadline,
  buildOrderJourney,
  isOrderHalted,
  SERVICE_ORDER_STATUS_LABELS,
  ServiceOrderType,
} from '@/shared/domain';
import { formatVnd } from '@/shared/lib';
import { filmProcessColors } from '@/shared/theme';
import {
  Badge,
  BrandMark,
  Button,
  Card,
  CardPressArea,
  HStack,
  Icon,
  MiniFilmStrip,
  ProcessChip,
  Text,
  VStack,
} from '@/shared/ui';
import { NotificationBellButton } from '@/shared/widgets';

const POPULAR_PROCESS_CHIPS = [
  { key: 'C41', label: 'C-41', color: filmProcessColors.C41 },
  { key: 'BW', label: 'B&W', color: filmProcessColors.BW },
  { key: 'E6', label: 'E-6', color: filmProcessColors.E6 },
  { key: 'ECN2', label: 'ECN-2', color: filmProcessColors.ECN2 },
] as const;

export function HomeHeroCard({
  firstName,
  isExpert,
}: {
  readonly firstName: string;
  readonly isExpert: boolean;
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
          <NotificationBellButton testID="home.open-notifications" />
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

export function HomeProcessChipsRow() {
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
            onPress={() =>
              router.push({ pathname: '/(tabs)/services', params: { process: chip.key } })
            }
          />
        ))}
      </HStack>
    </VStack>
  );
}

export function HomeOrderMetricsRow({
  activeOrdersCount,
  completedOrdersCount,
}: {
  readonly activeOrdersCount: number;
  readonly completedOrdersCount: number;
}) {
  return (
    <HStack gap="sm">
      <CardPressArea
        testID="home.metrics.active"
        accessibilityLabel={`Xem ${activeOrdersCount} đơn đang xử lý`}
        className="flex-1 min-w-0"
        onPress={() => router.push({ pathname: '/(tabs)/orders', params: { tab: 'active' } })}
      >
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
      </CardPressArea>
      <CardPressArea
        testID="home.metrics.completed"
        accessibilityLabel={`Xem ${completedOrdersCount} đơn hoàn thành`}
        className="flex-1 min-w-0"
        onPress={() => router.push({ pathname: '/(tabs)/orders', params: { tab: 'all' } })}
      >
        <Card className="flex-1 min-w-0">
          <VStack gap="xs">
            <HStack justify="between" align="center" gap="xs">
              <Text variant="caption" tone="muted" className="min-w-0 shrink">
                Kho ảnh trọn đời
              </Text>
              <Icon name="cloud-done-outline" size="xs" tone="success" />
            </HStack>
            <Text variant="title" tone="success" tabularNums>
              {completedOrdersCount}
            </Text>
          </VStack>
        </Card>
      </CardPressArea>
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

export const HomeActiveOrderCard = memo(function HomeActiveOrderCard({
  order,
}: {
  readonly order: ServiceOrderSummaryResponse;
}) {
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
          onPress={() =>
            router.push({ pathname: '/orders/[orderId]', params: { orderId: String(order.id) } })
          }
        />
      </VStack>
    </Card>
  );
});

export const HomeFeaturedLabCard = memo(function HomeFeaturedLabCard({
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
});
