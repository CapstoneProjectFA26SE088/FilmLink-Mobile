import { memo } from 'react';
import type { ServiceOrderSummaryResponse } from '@/shared/api';
import { SERVICE_ORDER_STATUS_LABELS, ServiceOrderStatus, ServiceOrderType } from '@/shared/domain';
import { formatDateVn, formatVnd } from '@/shared/lib';
import {
  Badge,
  type BadgeTone,
  Card,
  HStack,
  Icon,
  MiniFilmStrip,
  Text,
  VStack,
} from '@/shared/ui';
import {
  buildOrderHeadline,
  buildOrderJourney,
  isOrderHalted,
  resolveOrderActionHint,
} from '../model/orders';

export function resolveStatusBadgeTone(status: ServiceOrderStatus): BadgeTone {
  if (status === ServiceOrderStatus.DELIVERED || status === ServiceOrderStatus.CLOSED) {
    return 'success';
  }
  if (status === ServiceOrderStatus.CANCELLED || status === ServiceOrderStatus.SUSPENDED) {
    return 'danger';
  }
  if (
    status === ServiceOrderStatus.AWAITING_PAYMENT ||
    status === ServiceOrderStatus.AWAITING_TOP_UP
  ) {
    return 'warning';
  }
  return 'brand';
}

export function formatOrderItemsSummary(order: {
  readonly orderType: ServiceOrderType;
  readonly rollCount: number;
  readonly printLineCount: number;
}): string {
  if (order.orderType === ServiceOrderType.AI_PREVIEW_PRINT || order.rollCount === 0) {
    return order.printLineCount > 0
      ? `Đơn in ảnh từ Dương bản AI · ${order.printLineCount} hạng mục in`
      : 'Đơn in ảnh từ Dương bản AI';
  }
  return `${order.rollCount} cuộn phim`;
}

export const OrderCardSection = memo(function OrderCardSection({
  order,
  onPress,
}: {
  readonly order: ServiceOrderSummaryResponse;
  readonly onPress: (orderId: number) => void;
}) {
  const displayAmount = order.finalTotalVnd ?? order.estimatedTotalVnd;
  const returnAt = order.promisedReturnAt ?? order.expectedReturnAt;
  const summaryJourney = buildOrderJourney({
    status: order.status,
    createdAt: order.createdAt,
  });
  const summaryHeadline = buildOrderHeadline({
    status: order.status,
    expectedReturnAt: order.expectedReturnAt,
    promisedReturnAt: order.promisedReturnAt,
  });
  const actionHint = resolveOrderActionHint(order.status);

  return (
    <Card
      testID={`orders.card.${order.id}`}
      tone="elevated"
      accessibilityLabel={`Xem chi tiết đơn hàng ${order.orderCode}`}
      onPress={() => onPress(order.id)}
    >
      <VStack gap="sm">
        <VStack gap="xs">
          <HStack justify="between" align="center" gap="xs" className="flex-wrap">
            <Text variant="heading" mono numberOfLines={1} className="shrink">
              {order.orderCode}
            </Text>
            <Badge
              label={SERVICE_ORDER_STATUS_LABELS[order.status]}
              tone={resolveStatusBadgeTone(order.status)}
            />
          </HStack>
          <Text variant="caption" tone="muted">
            {order.labName ?? 'Phòng Lab đối tác'} · {formatOrderItemsSummary(order)}
          </Text>
        </VStack>

        <HStack justify="between" align="center" gap="xs" className="flex-wrap">
          <Text variant="secondary" className="flex-1 min-w-0" numberOfLines={1}>
            {summaryHeadline.title}
          </Text>
          {summaryHeadline.isOverdue ? (
            <Badge testID={`orders.overdue.${order.id}`} label="Quá hạn" tone="danger" />
          ) : null}
        </HStack>

        <MiniFilmStrip
          testID={`orders.mini-strip.${order.id}`}
          steps={summaryJourney}
          halted={isOrderHalted(order.status)}
        />

        <HStack justify="between" align="center" gap="xs" className="flex-wrap">
          <Text variant="caption" tone="secondary" className="min-w-0 shrink">
            {returnAt ? `Hẹn trả ${formatDateVn(returnAt)}` : 'Chờ lịch hẹn trả'}
          </Text>
          <Text variant="secondary" tone="brand" tabularNums>
            {formatVnd(displayAmount)}
          </Text>
        </HStack>

        <HStack justify="between" align="center" gap="xs" className="flex-wrap">
          {actionHint ? (
            <Badge
              testID={`orders.action-hint.${order.id}`}
              label={actionHint.label}
              tone={actionHint.tone}
            />
          ) : null}
          <HStack gap="xs" align="center" className="ml-auto">
            <Text variant="caption" tone="muted">
              Xem chi tiết
            </Text>
            <Icon name="chevron-forward" size="xs" tone="muted" />
          </HStack>
        </HStack>
      </VStack>
    </Card>
  );
});
