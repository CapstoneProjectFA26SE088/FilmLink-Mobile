import { router } from 'expo-router';
import type { ServiceOrderDetailResponse } from '@/shared/api';
import { SERVICE_ORDER_STATUS_LABELS, ServiceOrderStatus } from '@/shared/domain';
import { formatDateVn, formatVnd } from '@/shared/lib';
import { Alert, Badge, Button, Card, HStack, Icon, IconButton, Text, VStack } from '@/shared/ui';
import {
  canAnswerScheduleChangeOrder,
  canCancelOrder,
  canConfirmReceiptOrder,
  canPayOrder,
  isSignedUrlExpiredError,
  mapOrderApiError,
  resolvePayableAmountVnd,
} from '../model/orders';
import { OrderCancelSection, OrderScheduleChangeSection } from './OrderCancelScheduleSections';
import { formatOrderItemsSummary, resolveStatusBadgeTone } from './OrderCardSection';
import { OrderPayAtLabSection } from './OrderPayAtLabSection';
import {
  OrderConfirmReceiptSection,
  OrderLiveSyncBanner,
  OrderPaymentSection,
  OrderTopUpBanner,
} from './OrderPaymentReceiptSections';
import { OrderReviewSection } from './OrderReviewSection';

function formatLabAddress(lab: ServiceOrderDetailResponse['lab']): string | null {
  if (!lab) {
    return null;
  }
  const parts = [lab.addressLine, lab.district, lab.province].filter(Boolean);
  return parts.length > 0 ? parts.join(', ') : null;
}

export function OrderDetailHeader({
  orderId,
  orderCode,
  labName,
  onRefresh,
}: {
  readonly orderId: number | null;
  readonly orderCode: string | undefined;
  readonly labName: string | undefined;
  readonly onRefresh: () => void;
}) {
  const title = orderCode ?? (orderId !== null ? `Đơn #${orderId}` : 'Chi tiết đơn hàng');
  const subtitle = labName ?? 'Theo dõi tiến độ & thao tác đơn hàng';
  return (
    <HStack align="center" justify="between" className="pt-2">
      <HStack gap="sm" align="center" className="flex-1 min-w-0">
        <IconButton
          testID="orders.detail.back"
          icon="chevron-back"
          accessibilityLabel="Quay lại"
          onPress={() => router.back()}
        />
        <VStack gap="none" className="flex-1 min-w-0">
          <Text
            variant="heading"
            mono
            numberOfLines={1}
            adjustsFontSizeToFit
            minimumFontScale={0.85}
          >
            {title}
          </Text>
          <Text variant="caption" tone="muted" numberOfLines={1}>
            {subtitle}
          </Text>
        </VStack>
      </HStack>
      {orderId !== null ? (
        <Button
          testID="orders.detail.refresh"
          label="Làm mới"
          size="sm"
          variant="ghost"
          onPress={onRefresh}
        />
      ) : null}
    </HStack>
  );
}

export function OrderDetailStateAlerts({
  orderId,
  isLoading,
  isError,
  error,
  onRetry,
}: {
  readonly orderId: number | null;
  readonly isLoading: boolean;
  readonly isError: boolean;
  readonly error: unknown;
  readonly onRetry: () => void;
}) {
  if (orderId === null) {
    return <Alert testID="orders.detail.error" tone="danger" message="Mã đơn hàng không hợp lệ." />;
  }
  if (isLoading) {
    return (
      <Card testID="orders.detail.loading" tone="muted">
        <Text variant="secondary" tone="muted">
          Đang tải chi tiết đơn hàng...
        </Text>
      </Card>
    );
  }
  if (isError) {
    return (
      <VStack gap="sm">
        <Alert testID="orders.detail.error" tone="danger" message={mapOrderApiError(error)} />
        <Button
          testID="orders.detail.retry"
          label={isSignedUrlExpiredError(error) ? 'Làm mới liên kết ảnh' : 'Thử lại'}
          variant="outline"
          size="sm"
          onPress={onRetry}
        />
      </VStack>
    );
  }
  return null;
}

export function OrderDetailSummaryCard({
  detail,
  isFetching,
  dataUpdatedAt,
}: {
  readonly detail: ServiceOrderDetailResponse;
  readonly isFetching: boolean;
  readonly dataUpdatedAt: number;
}) {
  const displayAmount = detail.finalTotalVnd ?? detail.estimatedTotalVnd;
  const returnAt = detail.promisedReturnAt ?? detail.expectedReturnAt;
  const labAddress = formatLabAddress(detail.lab);
  const itemsLabel = formatOrderItemsSummary({
    orderType: detail.orderType,
    rollCount: detail.rolls.length,
    printLineCount: detail.printLines.length,
  });

  return (
    <Card tone="hero">
      <VStack gap="sm">
        <VStack gap="xs">
          <HStack justify="between" align="center" gap="xs" className="flex-wrap">
            <Text variant="heading" mono numberOfLines={1} className="shrink">
              {detail.orderCode}
            </Text>
            <Badge
              label={SERVICE_ORDER_STATUS_LABELS[detail.status]}
              tone={resolveStatusBadgeTone(detail.status)}
            />
          </HStack>
          <Text variant="caption" tone="muted">
            {detail.lab?.labName ?? 'Phòng Lab đối tác'} · {itemsLabel}
          </Text>
        </VStack>

        {labAddress ? (
          <Text variant="caption" tone="secondary">
            {labAddress}
          </Text>
        ) : null}

        <HStack justify="between" align="center" gap="xs" className="flex-wrap">
          <Text variant="caption" tone="secondary" className="min-w-0 shrink">
            {returnAt ? `Hẹn trả ${formatDateVn(returnAt)}` : 'Chờ lịch hẹn trả'}
          </Text>
          <Text variant="secondary" tone="brand" tabularNums>
            {formatVnd(displayAmount)}
          </Text>
        </HStack>

        <OrderLiveSyncBanner
          liveStatus={detail.status}
          isFetching={isFetching}
          expanded
          dataUpdatedAt={dataUpdatedAt}
        />

        <OrderTopUpBanner
          orderId={detail.id}
          liveStatus={detail.status}
          outstandingVnd={detail.outstandingVnd}
        />
      </VStack>
    </Card>
  );
}

export function OrderDetailActionsCard({
  detail,
  isCancelOpen,
  cancelReason,
  paymentNotice,
  onResetPaymentNotice,
  onPaymentNotice,
  onStartSettlementPoll,
  onOpenCancel,
  onCloseCancel,
  onChangeCancelReason,
  onCancelSuccess,
  onOpenComplaint,
  canReorder,
  onReorder,
}: {
  readonly detail: ServiceOrderDetailResponse;
  readonly isCancelOpen: boolean;
  readonly cancelReason: string;
  readonly paymentNotice: { readonly isSuccess: boolean; readonly message: string } | null;
  readonly onResetPaymentNotice: () => void;
  readonly onPaymentNotice: (notice: {
    readonly isSuccess: boolean;
    readonly message: string;
  }) => void;
  readonly onStartSettlementPoll: () => void;
  readonly onOpenCancel: () => void;
  readonly onCloseCancel: () => void;
  readonly onChangeCancelReason: (reason: string) => void;
  readonly onCancelSuccess: () => void;
  readonly onOpenComplaint: () => void;
  readonly canReorder: boolean;
  readonly onReorder: () => void;
}) {
  const displayAmount = detail.finalTotalVnd ?? detail.estimatedTotalVnd;
  const payableAmount = resolvePayableAmountVnd(displayAmount, detail.status, detail);

  return (
    <VStack gap="sm">
      {canPayOrder(detail.status) ? (
        <OrderPaymentSection
          orderId={detail.id}
          orderCode={detail.orderCode}
          amountVnd={payableAmount}
          isTopUp={detail.status === ServiceOrderStatus.AWAITING_TOP_UP}
          orderDetail={detail}
          paymentNotice={paymentNotice}
          onResetNotice={onResetPaymentNotice}
          onPaymentNotice={onPaymentNotice}
          onStartSettlementPoll={onStartSettlementPoll}
        />
      ) : null}

      {detail.payAtLabCollection ? (
        <OrderPayAtLabSection orderId={detail.id} collection={detail.payAtLabCollection} />
      ) : null}

      {canConfirmReceiptOrder(detail.status) ? (
        <OrderConfirmReceiptSection orderId={detail.id} />
      ) : null}

      {canAnswerScheduleChangeOrder(detail.status) ? (
        <OrderScheduleChangeSection orderId={detail.id} />
      ) : null}

      {canCancelOrder(detail.status) ? (
        <OrderCancelSection
          orderId={detail.id}
          isOpen={isCancelOpen}
          reason={cancelReason}
          onOpen={onOpenCancel}
          onClose={onCloseCancel}
          onChangeReason={onChangeCancelReason}
          onSuccess={onCancelSuccess}
        />
      ) : null}

      {canReorder ? (
        <Button
          testID="orders.detail.reorder"
          label="Đặt lại đơn này"
          size="sm"
          variant="secondary"
          icon={<Icon name="repeat-outline" size="xs" tone="brand" />}
          onPress={onReorder}
        />
      ) : null}

      <OrderReviewSection
        orderId={detail.id}
        orderStatus={detail.status}
        labName={detail.lab?.labName ?? null}
      />

      <Button
        testID={`orders.complaint.open.${detail.id}`}
        label="Khiếu nại đơn hàng"
        size="sm"
        variant="outline"
        icon={<Icon name="alert-circle-outline" size="xs" tone="danger" />}
        onPress={onOpenComplaint}
      />
    </VStack>
  );
}
