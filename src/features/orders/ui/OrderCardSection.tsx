import { memo, useState } from 'react';
import type { ServiceOrderSummaryResponse } from '@/shared/api';
import { SERVICE_ORDER_STATUS_LABELS, ServiceOrderStatus, ServiceOrderType } from '@/shared/domain';
import { formatDateVn, formatVnd } from '@/shared/lib';
import {
  Badge,
  type BadgeTone,
  Button,
  Card,
  HStack,
  MiniFilmStrip,
  Text,
  VStack,
} from '@/shared/ui';
import {
  buildOrderHeadline,
  buildOrderJourney,
  canAnswerScheduleChangeOrder,
  canCancelOrder,
  canConfirmReceiptOrder,
  canPayOrder,
  isOrderHalted,
  resolvePayableAmountVnd,
} from '../model/orders';
import { useOrderDetailQuery } from '../queries/useOrderActionMutations';
import { OrderCancelSection, OrderScheduleChangeSection } from './OrderCancelScheduleSections';
import { OrderExpandedSection } from './OrderDetailContent';
import {
  OrderConfirmReceiptSection,
  OrderLiveSyncBanner,
  OrderPaymentSection,
  OrderTopUpBanner,
} from './OrderPaymentReceiptSections';

function resolveStatusBadgeTone(status: ServiceOrderStatus): BadgeTone {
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

function formatOrderItemsSummary(order: ServiceOrderSummaryResponse): string {
  if (order.orderType === ServiceOrderType.AI_PREVIEW_PRINT || order.rollCount === 0) {
    return order.printLineCount > 0
      ? `Đơn in ảnh từ Dương bản AI · ${order.printLineCount} hạng mục in`
      : 'Đơn in ảnh từ Dương bản AI';
  }
  return `${order.rollCount} cuộn phim`;
}

export const OrderCardSection = memo(function OrderCardSection({
  order,
  defaultExpanded,
  isCancelOpen,
  cancelReason,
  onOpenCancel,
  onCloseCancel,
  onChangeCancelReason,
  onCancelSuccess,
}: {
  readonly order: ServiceOrderSummaryResponse;
  readonly defaultExpanded: boolean;
  readonly isCancelOpen: boolean;
  readonly cancelReason: string;
  readonly onOpenCancel: (orderId: number) => void;
  readonly onCloseCancel: () => void;
  readonly onChangeCancelReason: (reason: string) => void;
  readonly onCancelSuccess: () => void;
}) {
  const [expanded, setExpanded] = useState(defaultExpanded);
  const [settlementStartedAtMs, setSettlementStartedAtMs] = useState<number | null>(null);
  const [paymentNotice, setPaymentNotice] = useState<{
    readonly isSuccess: boolean;
    readonly message: string;
  } | null>(null);

  const detailQuery = useOrderDetailQuery({
    orderId: order.id,
    fallbackStatus: order.status,
    enabled: expanded || order.status === ServiceOrderStatus.AWAITING_TOP_UP,
    settlementStartedAtMs,
  });

  const liveStatus = detailQuery.data?.status ?? order.status;
  const displayAmount = order.finalTotalVnd ?? order.estimatedTotalVnd;
  const outstandingVnd = detailQuery.data?.outstandingVnd ?? null;
  const payableAmount = resolvePayableAmountVnd(displayAmount, liveStatus, detailQuery.data);
  const returnAt = order.promisedReturnAt ?? order.expectedReturnAt;
  const summaryJourney = buildOrderJourney({
    status: liveStatus,
    paymentMethod: detailQuery.data?.paymentMethod,
    stages: detailQuery.data?.stages,
    createdAt: order.createdAt,
  });
  const summaryHeadline = buildOrderHeadline({
    status: liveStatus,
    expectedReturnAt: order.expectedReturnAt,
    promisedReturnAt: order.promisedReturnAt,
    filmHandoverMethod: detailQuery.data?.filmHandoverMethod,
    outstandingVnd,
    keepNegativesAtLab: detailQuery.data?.keepNegativesAtLab,
    filmReturnPending: detailQuery.data?.filmReturnPending,
    stages: detailQuery.data?.stages,
  });

  return (
    <Card>
      <VStack gap="sm">
        <HStack justify="between" align="center" gap="sm">
          <VStack gap="none" className="flex-1 min-w-0">
            <Text variant="heading" mono>
              {order.orderCode}
            </Text>
            <Text variant="caption" tone="muted">
              {order.labName ?? 'Phòng Lab đối tác'} · {formatOrderItemsSummary(order)}
            </Text>
          </VStack>
          <Badge
            label={SERVICE_ORDER_STATUS_LABELS[liveStatus]}
            tone={resolveStatusBadgeTone(liveStatus)}
          />
        </HStack>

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
          halted={isOrderHalted(liveStatus)}
        />

        <HStack justify="between" align="center" gap="xs" className="flex-wrap">
          <Text variant="caption" tone="secondary" className="min-w-0 shrink">
            {returnAt ? `Hẹn trả ${formatDateVn(returnAt)}` : 'Chờ lịch hẹn trả'}
          </Text>
          <Text variant="secondary" tone="brand" tabularNums>
            {formatVnd(displayAmount)}
          </Text>
        </HStack>

        <OrderLiveSyncBanner
          liveStatus={liveStatus}
          isFetching={detailQuery.isFetching}
          expanded={expanded}
          dataUpdatedAt={detailQuery.dataUpdatedAt}
        />

        <OrderTopUpBanner
          orderId={order.id}
          liveStatus={liveStatus}
          outstandingVnd={outstandingVnd}
        />

        {canPayOrder(liveStatus) ? (
          <OrderPaymentSection
            orderId={order.id}
            orderCode={order.orderCode}
            amountVnd={payableAmount}
            isTopUp={liveStatus === ServiceOrderStatus.AWAITING_TOP_UP}
            orderDetail={detailQuery.data}
            paymentNotice={paymentNotice}
            onResetNotice={() => setPaymentNotice(null)}
            onPaymentNotice={setPaymentNotice}
            onStartSettlementPoll={() => setSettlementStartedAtMs(Date.now())}
          />
        ) : null}

        {canConfirmReceiptOrder(liveStatus) ? (
          <OrderConfirmReceiptSection orderId={order.id} />
        ) : null}

        {canAnswerScheduleChangeOrder(liveStatus) ? (
          <OrderScheduleChangeSection orderId={order.id} />
        ) : null}

        {canCancelOrder(liveStatus) ? (
          <OrderCancelSection
            orderId={order.id}
            isOpen={isCancelOpen}
            reason={cancelReason}
            onOpen={() => onOpenCancel(order.id)}
            onClose={onCloseCancel}
            onChangeReason={onChangeCancelReason}
            onSuccess={onCancelSuccess}
          />
        ) : null}

        <Button
          testID={`orders.toggle.${order.id}`}
          label={expanded ? 'Thu gọn chi tiết' : 'Xem tiến độ & Ảnh bàn giao'}
          size="sm"
          variant="outline"
          onPress={() => setExpanded((prev) => !prev)}
        />

        {expanded ? (
          <OrderExpandedSection
            orderId={order.id}
            isLoading={detailQuery.isLoading}
            error={detailQuery.error}
            detail={detailQuery.data}
            onRetry={() => void detailQuery.refetch()}
          />
        ) : null}
      </VStack>
    </Card>
  );
});
