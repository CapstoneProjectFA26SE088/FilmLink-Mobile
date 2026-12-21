import { useState } from 'react';
import {
  filmLinkApi,
  isLiveSyncOrderStatus,
  type PaymentReturnResponse,
  type ServiceOrderDetailResponse,
} from '@/shared/api';
import { ServiceOrderStatus } from '@/shared/domain';
import { describeVnpayResponseCode, formatDateTimeVn, formatVnd } from '@/shared/lib';
import { Alert, Badge, Button, HStack, Text, VStack } from '@/shared/ui';
import { VnpayCheckoutModal } from '@/shared/widgets';
import { mapOrderApiError } from '../model/orders';
import {
  type ResolvedOrderPaymentUrl,
  useConfirmReceiptMutation,
  useOrderPaymentMutation,
} from '../queries/useOrderActionMutations';

function formatVnpayReceiptNotice(result: PaymentReturnResponse): {
  readonly isSuccess: boolean;
  readonly message: string;
} {
  const isSuccess = Boolean(result.success);
  const txnSuffix = result.transactionCode ? ` · Mã GD: ${result.transactionCode}` : '';
  const amountSuffix = result.amountVnd !== null ? ` · ${formatVnd(result.amountVnd)}` : '';
  if (isSuccess) {
    return {
      isSuccess: true,
      message: `Thanh toán VNPay thành công${txnSuffix}${amountSuffix}.`,
    };
  }
  const reason = result.message?.trim() || describeVnpayResponseCode(result.responseCode);
  return {
    isSuccess: false,
    message: `${reason}${txnSuffix}`,
  };
}

export function OrderPaymentSection({
  orderId,
  orderCode,
  amountVnd,
  isTopUp,
  orderDetail,
  onResetNotice,
  onPaymentNotice,
  onStartSettlementPoll,
  paymentNotice,
}: {
  readonly orderId: number;
  readonly orderCode: string;
  readonly amountVnd: number;
  readonly isTopUp: boolean;
  readonly orderDetail: ServiceOrderDetailResponse | undefined;
  readonly onResetNotice: () => void;
  readonly onPaymentNotice: (notice: {
    readonly isSuccess: boolean;
    readonly message: string;
  }) => void;
  readonly onStartSettlementPoll: () => void;
  readonly paymentNotice: { readonly isSuccess: boolean; readonly message: string } | null;
}) {
  const [checkoutState, setCheckoutState] = useState<ResolvedOrderPaymentUrl | null>(null);
  const { vnpayMutation, refreshOrderPayments } = useOrderPaymentMutation({
    orderId,
    amountVnd,
    orderDetail,
  });

  const handlePayVnpay = async () => {
    onResetNotice();
    try {
      const resolved = await vnpayMutation.mutateAsync();
      setCheckoutState(resolved);
    } catch {
      onResetNotice();
    }
  };

  const handleRefreshPayments = async () => {
    onStartSettlementPoll();
    await refreshOrderPayments();
  };

  return (
    <VStack gap="xs">
      <Button
        testID={`orders.pay.${orderId}`}
        label={
          vnpayMutation.isPending
            ? 'Đang kết nối VNPay...'
            : isTopUp
              ? 'Thanh toán chênh lệch (VNPay)'
              : 'Thanh toán VNPay Sandbox'
        }
        size="sm"
        variant="primary"
        loading={vnpayMutation.isPending}
        onPress={() => void handlePayVnpay()}
      />
      {vnpayMutation.isError ? (
        <Alert
          testID={`orders.pay-error.${orderId}`}
          tone="danger"
          message={mapOrderApiError(vnpayMutation.error)}
        />
      ) : null}
      {paymentNotice ? (
        <Alert
          testID={`orders.pay-notice.${orderId}`}
          tone={paymentNotice.isSuccess ? 'info' : 'danger'}
          message={paymentNotice.message}
        />
      ) : null}
      <VnpayCheckoutModal
        visible={checkoutState !== null}
        paymentUrl={checkoutState?.url ?? null}
        title={`Thanh toán đơn ${orderCode}`}
        isSandboxSpike={checkoutState?.isSandboxSpike ?? true}
        onVerifyReturn={(queryParams) => filmLinkApi.verifyVnpayReturn(queryParams)}
        onRefreshStatus={handleRefreshPayments}
        onCompleted={(result) => {
          onPaymentNotice(formatVnpayReceiptNotice(result));
          void handleRefreshPayments();
        }}
        onClose={() => {
          setCheckoutState(null);
          onStartSettlementPoll();
        }}
      />
    </VStack>
  );
}

export function OrderConfirmReceiptSection({ orderId }: { readonly orderId: number }) {
  const confirmMutation = useConfirmReceiptMutation(orderId);

  return (
    <VStack gap="xs">
      <Button
        testID={`orders.confirm-receipt.${orderId}`}
        label={confirmMutation.isPending ? 'Đang xác nhận...' : 'Xác nhận đã nhận phim'}
        size="sm"
        variant="primary"
        loading={confirmMutation.isPending}
        onPress={() => {
          void confirmMutation.mutateAsync().catch(() => undefined);
        }}
      />
      {confirmMutation.isError ? (
        <Alert
          testID={`orders.confirm-error.${orderId}`}
          tone="danger"
          message={mapOrderApiError(confirmMutation.error)}
        />
      ) : null}
    </VStack>
  );
}

export function OrderLiveSyncBanner({
  liveStatus,
  isFetching,
  expanded,
  dataUpdatedAt,
}: {
  readonly liveStatus: ServiceOrderStatus;
  readonly isFetching: boolean;
  readonly expanded: boolean;
  readonly dataUpdatedAt: number;
}) {
  if (!isLiveSyncOrderStatus(liveStatus)) {
    return null;
  }
  const timestampLabel =
    expanded && dataUpdatedAt > 0
      ? `Cập nhật ${formatDateTimeVn(new Date(dataUpdatedAt).toISOString())}`
      : null;

  return (
    <HStack justify="between" align="center" gap="xs" className="flex-wrap">
      <Badge label={isFetching ? 'Đang đồng bộ' : 'Theo dõi trực tiếp'} tone="info" />
      {timestampLabel ? (
        <Text variant="caption" tone="muted" className="min-w-0 shrink">
          {timestampLabel}
        </Text>
      ) : null}
    </HStack>
  );
}

export function OrderTopUpBanner({
  orderId,
  liveStatus,
  outstandingVnd,
}: {
  readonly orderId: number;
  readonly liveStatus: ServiceOrderStatus;
  readonly outstandingVnd: number | null;
}) {
  const hasOutstanding = outstandingVnd !== null && outstandingVnd > 0;
  if (liveStatus !== ServiceOrderStatus.AWAITING_TOP_UP && !hasOutstanding) {
    return null;
  }
  const message = hasOutstanding
    ? `Phát sinh chênh lệch ${formatVnd(outstandingVnd)} sau kiểm đếm. Vui lòng thanh toán bổ sung qua VNPay.`
    : 'Đơn đang chờ thanh toán phần chênh lệch phát sinh qua VNPay.';
  return <Alert testID={`orders.top-up.${orderId}`} tone="warning" message={message} />;
}
