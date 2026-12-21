import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { router } from 'expo-router';
import { memo, useRef, useState } from 'react';
import {
  type AnyOrderPrintLine,
  type CancellationQuoteResponse,
  type FilmRollResponse,
  filmLinkApi,
  filmLinkQueryKeys,
  isLiveSyncOrderStatus,
  ORDER_STALE_TIME_MS,
  type OrderHandoverResponse,
  type PaymentReturnResponse,
  resolveOrderDetailPollInterval,
  type ServiceOrderDetailResponse,
  type ServiceOrderSummaryResponse,
} from '@/shared/api';
import {
  FILM_ROLL_STATUS_LABELS,
  HANDOVER_POINT_LABELS,
  PAPER_SURFACE_LABELS,
  PaperSurface,
  PROFILE_SOURCE_LABELS,
  ScheduleChangeChoice,
  SERVICE_ORDER_STATUS_LABELS,
  ServiceOrderStatus,
  ServiceOrderType,
} from '@/shared/domain';
import {
  describeVnpayResponseCode,
  extractEmbeddedOrderPaymentUrl,
  formatDateTimeVn,
  formatDateVn,
  formatVnd,
  normalizeProblemDetail,
  selectActiveOrderPaymentUrl,
} from '@/shared/lib';
import {
  Alert,
  Badge,
  type BadgeTone,
  Button,
  Card,
  FilmStrip,
  HStack,
  Icon,
  Input,
  MediaImage,
  MiniFilmStrip,
  Text,
  VStack,
} from '@/shared/ui';
import { VnpayCheckoutModal } from '@/shared/widgets';
import {
  buildOrderHeadline,
  buildOrderJourney,
  buildOrderStageTimeline,
  canAnswerScheduleChangeOrder,
  canCancelOrder,
  canConfirmReceiptOrder,
  canPayOrder,
  computeOrderProgressPct,
  formatCancellationQuoteSummary,
  isOrderHalted,
  isSignedUrlExpiredError,
  mapOrderApiError,
  type OrderStageTimelineItem,
  resolvePayableAmountVnd,
  SCHEDULE_CHANGE_ACTIVE_CHOICES,
  validateCancelReason,
  validateScheduleChangeInput,
} from '../model/orders';
import { OrderReviewSection } from './OrderReviewSection';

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

function OrderTimelineRow({ step }: { readonly step: OrderStageTimelineItem }) {
  const iconName = step.isDone
    ? 'checkmark-circle'
    : step.isCurrent
      ? 'ellipse'
      : 'ellipse-outline';
  const tone = step.isCurrent ? 'brand' : step.isDone ? 'success' : 'muted';
  return (
    <HStack justify="between" align="center" gap="sm">
      <HStack gap="xs" align="center" className="flex-1 min-w-0">
        <Icon name={iconName} size="xs" tone={tone} />
        <VStack gap="none" className="flex-1 min-w-0">
          <Text variant="caption" tone={tone}>
            {step.label}
          </Text>
          {step.adminReversion ? (
            <Text variant="caption" tone="warning">
              Admin đã điều chỉnh hoàn tác bước
            </Text>
          ) : null}
          {step.note ? (
            <Text variant="caption" tone="muted">
              {step.note}
            </Text>
          ) : null}
        </VStack>
      </HStack>
      {step.recordedAt ? (
        <Text variant="caption" tone="muted">
          {formatDateVn(step.recordedAt)}
        </Text>
      ) : null}
    </HStack>
  );
}

function OrderTimelineSection({
  timeline,
}: {
  readonly timeline: readonly OrderStageTimelineItem[];
}) {
  return (
    <VStack gap="xs">
      {timeline.map((step) => (
        <OrderTimelineRow key={step.stage} step={step} />
      ))}
    </VStack>
  );
}

function OrderRollRowItem({
  roll,
  onRefreshSignedUrls,
}: {
  readonly roll: FilmRollResponse;
  readonly onRefreshSignedUrls: () => void;
}) {
  const stockLabel = roll.filmStockNameText ?? `Danh mục #${roll.filmStockId ?? '-'}`;
  const stopsLabel = roll.pushPullStops > 0 ? `+${roll.pushPullStops}` : String(roll.pushPullStops);
  const archiveRollId = roll.archiveRollId;
  const retriedUrlsRef = useRef<Set<string>>(new Set());
  const scanSourceLabel = roll.scanProfileSource
    ? PROFILE_SOURCE_LABELS[roll.scanProfileSource]
    : 'Xác nhận';

  const handlePhotoError = (uri: string) => {
    if (retriedUrlsRef.current.has(uri)) {
      return;
    }
    retriedUrlsRef.current.add(uri);
    onRefreshSignedUrls();
  };

  return (
    <VStack gap="xs">
      <HStack justify="between" align="center" gap="sm">
        <VStack gap="none" className="flex-1 min-w-0">
          <Text variant="caption">
            Cuộn #{roll.rollSequence} · {stockLabel}
          </Text>
          <Text variant="caption" tone="muted">
            {roll.exposureCount} kiểu · ISO {roll.shootingIso ?? 'Mặc định'} · Push/Pull{' '}
            {stopsLabel}
          </Text>
          {roll.scanProfile ? (
            <Text variant="caption" tone="secondary">
              Profile Scan ({scanSourceLabel}): Nhiệt {roll.scanProfile.temperature} · Tint{' '}
              {roll.scanProfile.tint} · Bão hòa {roll.scanProfile.saturation} · Tương phản{' '}
              {roll.scanProfile.contrast} · EV {roll.scanProfile.density.toFixed(1)}
            </Text>
          ) : null}
        </VStack>
        <Badge label={FILM_ROLL_STATUS_LABELS[roll.status]} tone="neutral" />
      </HStack>
      {archiveRollId !== null ? (
        <Button
          testID={`orders.roll-archive.${archiveRollId}`}
          label="Mở Lưu trữ số cuộn này"
          size="sm"
          variant="secondary"
          onPress={() =>
            router.push({
              pathname: '/archive/[archiveRollId]',
              params: { archiveRollId: String(archiveRollId) },
            })
          }
        />
      ) : null}
      {roll.film && roll.film.warnings.length > 0 ? (
        <VStack gap="xs">
          {roll.film.warnings.map((warning) => (
            <Alert
              key={`${roll.id}-${warning.code}`}
              testID={`orders.roll-warning.${roll.id}.${warning.code}`}
              tone={warning.code === 'INCOMPATIBLE_PROCESS' ? 'danger' : 'warning'}
              message={warning.message}
            />
          ))}
        </VStack>
      ) : null}
      {roll.damageNote || roll.damagePhotos.length > 0 ? (
        <VStack gap="xs">
          <Alert
            testID={`orders.roll-damage.${roll.id}`}
            tone="warning"
            message={
              roll.damageNote
                ? `Sự cố cuộn phim: ${roll.damageNote}`
                : 'Phòng Lab đã đính kèm ảnh ghi nhận sự cố cuộn phim.'
            }
          />
          {roll.damagePhotos.map((photo) => (
            <MediaImage
              key={photo.id}
              uri={photo.url}
              accessibilityLabel={`Ảnh sự cố cuộn ${roll.rollSequence}-${photo.id}`}
              onError={() => handlePhotoError(photo.url)}
            />
          ))}
        </VStack>
      ) : null}
    </VStack>
  );
}

function OrderRollsSection({
  rolls,
  onRefreshSignedUrls,
}: {
  readonly rolls: readonly FilmRollResponse[];
  readonly onRefreshSignedUrls: () => void;
}) {
  if (rolls.length === 0) {
    return null;
  }
  return (
    <Card tone="muted">
      <VStack gap="xs">
        <Text variant="secondary">Chi tiết cuộn phim ({rolls.length})</Text>
        {rolls.map((roll) => (
          <OrderRollRowItem key={roll.id} roll={roll} onRefreshSignedUrls={onRefreshSignedUrls} />
        ))}
      </VStack>
    </Card>
  );
}

function resolvePrintLineDisplay(line: AnyOrderPrintLine) {
  const code = 'code' in line ? (line.code ?? `#${line.printSizeId}`) : line.printSizeCode;
  const displayName =
    'displayName' in line
      ? (line.displayName ?? `Khổ in #${line.printSizeId}`)
      : line.printSizeName;
  const hasDimensions =
    'widthMm' in line && 'heightMm' in line && line.widthMm !== null && line.heightMm !== null;
  return {
    code,
    displayName,
    noteText: 'note' in line ? line.note : null,
    rollSeq: 'rollSequence' in line ? line.rollSequence : null,
    dimensions: hasDimensions ? `${line.widthMm}×${line.heightMm} mm · ` : '',
    billable: 'billable' in line ? line.billable : true,
    printProfile: 'printProfile' in line ? line.printProfile : null,
    profileSource: 'printProfileSource' in line ? line.printProfileSource : null,
  };
}

function OrderPrintLineRowItem({ line }: { readonly line: AnyOrderPrintLine }) {
  const info = resolvePrintLineDisplay(line);
  const profileSourceLabel = info.profileSource
    ? PROFILE_SOURCE_LABELS[info.profileSource]
    : 'Xác nhận';
  const paperSurfaceLabel = info.printProfile
    ? PAPER_SURFACE_LABELS[info.printProfile.paperSurface ?? PaperSurface.LUSTRE]
    : null;
  return (
    <VStack gap="none">
      <HStack justify="between" align="center" gap="sm">
        <VStack gap="none" className="flex-1 min-w-0">
          <Text variant="caption">
            Khổ {info.code} · {info.displayName}
            {info.rollSeq !== null ? ` · Cuộn #${info.rollSeq}` : ''}
          </Text>
          <Text variant="caption" tone="muted">
            {info.dimensions}Số lượng: {line.quantity} ảnh · Đơn giá {formatVnd(line.unitPriceVnd)}
          </Text>
          {info.printProfile ? (
            <Text variant="caption" tone="secondary">
              Profile In ({profileSourceLabel}): Sáng {info.printProfile.brightness} · CMY{' '}
              {info.printProfile.cyan}/{info.printProfile.magenta}/{info.printProfile.yellow} · Giấy{' '}
              {paperSurfaceLabel}
            </Text>
          ) : null}
        </VStack>
        <Badge
          label={info.billable ? formatVnd(line.amountVnd) : 'Không tính phí'}
          tone={info.billable ? 'brand' : 'warning'}
        />
      </HStack>
      {info.noteText ? (
        <Text variant="caption" tone="muted">
          Ghi chú: {info.noteText}
        </Text>
      ) : null}
    </VStack>
  );
}

function OrderPrintLinesSection({
  printLines,
  printSubtotalVnd,
}: {
  readonly printLines: readonly AnyOrderPrintLine[];
  readonly printSubtotalVnd?: number;
}) {
  if (printLines.length === 0) {
    return null;
  }
  return (
    <Card tone="muted">
      <VStack gap="xs">
        <HStack justify="between" align="center" gap="xs">
          <Text variant="secondary">Chi tiết ảnh in ({printLines.length})</Text>
          {typeof printSubtotalVnd === 'number' && printSubtotalVnd > 0 ? (
            <Badge label={`Tính phí: ${formatVnd(printSubtotalVnd)}`} tone="brand" />
          ) : null}
        </HStack>
        {printLines.map((line) => (
          <OrderPrintLineRowItem key={line.id} line={line} />
        ))}
      </VStack>
    </Card>
  );
}

function OrderHandoversSection({
  orderId,
  handovers,
  onRefreshSignedUrls,
}: {
  readonly orderId: number;
  readonly handovers: readonly OrderHandoverResponse[];
  readonly onRefreshSignedUrls: () => void;
}) {
  if (handovers.length === 0) {
    return null;
  }
  const hasPhotos = handovers.some((handover) => handover.photos.length > 0);

  return (
    <Card tone="muted">
      <VStack gap="sm">
        <HStack justify="between" align="center" gap="xs" className="flex-wrap">
          <Text variant="secondary" className="min-w-0 shrink">
            Biên bản & Ảnh bàn giao ({handovers.length})
          </Text>
          {hasPhotos ? (
            <Button
              testID={`orders.refresh-photos.${orderId}`}
              label="Làm mới ảnh"
              size="sm"
              variant="ghost"
              onPress={onRefreshSignedUrls}
            />
          ) : null}
        </HStack>
        {handovers.map((handover) => {
          const sortedPhotos = [...handover.photos].sort((a, b) => a.displayOrder - b.displayOrder);
          const handoverScopeLabel =
            handover.rollCount === 0 ? 'Bàn giao ảnh in' : `${handover.rollCount} cuộn`;
          return (
            <VStack key={handover.id} gap="xs">
              <Text variant="caption">
                {HANDOVER_POINT_LABELS[handover.handoverPoint]} · {handoverScopeLabel} ·{' '}
                {formatDateTimeVn(handover.occurredAt)}
              </Text>
              {handover.note ? (
                <Text variant="caption" tone="muted">
                  {handover.note}
                </Text>
              ) : null}
              {sortedPhotos.map((photo) => (
                <MediaImage
                  key={photo.id}
                  uri={photo.url}
                  accessibilityLabel={`Ảnh bàn giao ${handover.id}-${photo.id}`}
                />
              ))}
            </VStack>
          );
        })}
      </VStack>
    </Card>
  );
}

function OrderDetailContent({
  orderId,
  detail,
  onRefreshSignedUrls,
}: {
  readonly orderId: number;
  readonly detail: ServiceOrderDetailResponse;
  readonly onRefreshSignedUrls: () => void;
}) {
  const timeline = buildOrderStageTimeline(detail.stages);
  const progressPct = computeOrderProgressPct(detail.status, detail.stages);
  const journey = buildOrderJourney({
    status: detail.status,
    paymentMethod: detail.paymentMethod,
    stages: detail.stages,
    createdAt: detail.createdAt,
    acceptedAt: detail.acceptedAt,
    deliveredAt: detail.deliveredAt,
  });
  const headline = buildOrderHeadline({
    status: detail.status,
    expectedReturnAt: detail.expectedReturnAt,
    promisedReturnAt: detail.promisedReturnAt,
    filmHandoverMethod: detail.filmHandoverMethod,
    outstandingVnd: detail.outstandingVnd,
    keepNegativesAtLab: detail.keepNegativesAtLab,
    filmReturnPending: detail.filmReturnPending,
    stages: detail.stages,
  });
  const halted = isOrderHalted(detail.status);

  return (
    <VStack gap="sm">
      <Card
        testID={`orders.headline-card.${orderId}`}
        tone={headline.isOverdue ? 'warning' : headline.isActionRequired ? 'marigold' : 'muted'}
        className="p-3"
      >
        <VStack gap="xs">
          <HStack justify="between" align="center" gap="xs" className="flex-wrap">
            <Text variant="secondary" className="flex-1 min-w-0">
              {headline.title}
            </Text>
            {headline.isOverdue ? <Badge label="Quá hạn" tone="danger" /> : null}
          </HStack>
          <Text variant="caption" tone="secondary">
            {headline.detail}
          </Text>
        </VStack>
      </Card>
      <HStack justify="between" align="center" gap="xs" className="flex-wrap">
        <Text variant="secondary" className="min-w-0 shrink">
          Tiến độ xử lý
        </Text>
        <Badge
          label={`${progressPct}%`}
          tone={halted ? 'danger' : progressPct === 100 ? 'success' : 'info'}
        />
      </HStack>
      <FilmStrip testID={`orders.film-strip.${orderId}`} steps={journey} halted={halted} />
      {detail.keepNegativesAtLab ? (
        <Alert
          testID={`orders.keep-negatives.${orderId}`}
          tone="info"
          message="Đơn này chọn để Lab lưu giữ âm bản vật lý."
        />
      ) : null}
      {detail.cancellationReason ? (
        <Alert
          testID={`orders.cancel-reason-note.${orderId}`}
          tone="warning"
          message={`Lý do hủy: ${detail.cancellationReason}`}
        />
      ) : null}
      {detail.filmReturnPending ? (
        <Alert
          testID={`orders.film-return-pending.${orderId}`}
          tone="warning"
          message="Phim đang chờ Lab bàn giao trả lại cho bạn sau khi hủy đơn."
        />
      ) : null}
      <OrderTimelineSection timeline={timeline} />
      <OrderRollsSection rolls={detail.rolls} onRefreshSignedUrls={onRefreshSignedUrls} />
      <OrderPrintLinesSection
        printLines={detail.printLines}
        printSubtotalVnd={detail.printSubtotalVnd}
      />
      <OrderHandoversSection
        orderId={orderId}
        handovers={detail.handovers}
        onRefreshSignedUrls={onRefreshSignedUrls}
      />
      <OrderReviewSection
        orderId={orderId}
        orderStatus={detail.status}
        labName={detail.lab?.labName ?? null}
      />
    </VStack>
  );
}

type ResolvedOrderPaymentUrl = {
  readonly url: string;
  readonly isSandboxSpike: boolean;
};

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

async function resolveOrderPaymentCheckoutUrl(
  orderId: number,
  amountVnd: number,
  orderDetail: ServiceOrderDetailResponse | undefined,
): Promise<ResolvedOrderPaymentUrl> {
  if (orderDetail?.status !== ServiceOrderStatus.AWAITING_TOP_UP) {
    const paymentId = orderDetail?.payment?.paymentId;
    if (paymentId && orderDetail?.payment?.status === 'PENDING') {
      const latest = await filmLinkApi.fetchPaymentById(paymentId).catch(() => null);
      if (latest?.status === 'PENDING' && latest.paymentUrl) {
        return { url: latest.paymentUrl, isSandboxSpike: false };
      }
    }
    const embeddedUrl = extractEmbeddedOrderPaymentUrl(orderDetail?.payment);
    if (embeddedUrl) {
      return { url: embeddedUrl, isSandboxSpike: false };
    }
  }
  try {
    const link = await filmLinkApi.createOrderPaymentUrl(orderId);
    return { url: link.paymentUrl, isSandboxSpike: false };
  } catch (error) {
    if (normalizeProblemDetail(error).status !== 404) {
      throw error;
    }
  }
  const orderPayments = await filmLinkApi.fetchPaymentsByOrder(orderId).catch(() => []);
  const linkedUrl = selectActiveOrderPaymentUrl(orderPayments);
  if (linkedUrl) {
    return { url: linkedUrl, isSandboxSpike: false };
  }
  const fallback = await filmLinkApi.createVnpaySandboxUrl({
    amountVnd: Math.max(10_000, amountVnd),
    locale: 'vn',
  });
  return { url: fallback.paymentUrl, isSandboxSpike: true };
}

function OrderPaymentSection({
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
  const queryClient = useQueryClient();
  const [checkoutState, setCheckoutState] = useState<ResolvedOrderPaymentUrl | null>(null);

  const vnpayMutation = useMutation({
    mutationFn: () => resolveOrderPaymentCheckoutUrl(orderId, amountVnd, orderDetail),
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

  const refreshOrderPayments = async () => {
    onStartSettlementPoll();
    await queryClient.invalidateQueries({ queryKey: filmLinkQueryKeys.orders.all });
    await queryClient.invalidateQueries({ queryKey: filmLinkQueryKeys.payments.byOrder(orderId) });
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
        onRefreshStatus={refreshOrderPayments}
        onCompleted={(result) => {
          onPaymentNotice(formatVnpayReceiptNotice(result));
          void refreshOrderPayments();
        }}
        onClose={() => {
          setCheckoutState(null);
          onStartSettlementPoll();
        }}
      />
    </VStack>
  );
}

function OrderConfirmReceiptSection({ orderId }: { readonly orderId: number }) {
  const queryClient = useQueryClient();
  const confirmMutation = useMutation({
    mutationFn: () => filmLinkApi.confirmServiceOrderReceipt(orderId),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: filmLinkQueryKeys.orders.all });
      await queryClient.invalidateQueries({ queryKey: filmLinkQueryKeys.archive.all });
    },
  });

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

function OrderCancellationQuotePreview({
  orderId,
  quote,
  isLoading,
  error,
}: {
  readonly orderId: number;
  readonly quote: CancellationQuoteResponse | undefined;
  readonly isLoading: boolean;
  readonly error: unknown;
}) {
  if (isLoading) {
    return (
      <Text testID={`orders.cancel-quote-loading.${orderId}`} variant="caption" tone="muted">
        Đang tính phí hủy và số tiền hoàn dự kiến...
      </Text>
    );
  }
  if (error) {
    return (
      <Alert
        testID={`orders.cancel-quote-error.${orderId}`}
        tone="warning"
        message={mapOrderApiError(error)}
      />
    );
  }
  if (!quote) {
    return null;
  }
  if (!quote.cancellable) {
    return (
      <Alert
        testID={`orders.cancel-blocked.${orderId}`}
        tone="danger"
        message={quote.reasonIfNot ?? 'Đơn hàng hiện không thể hủy.'}
      />
    );
  }
  const summary = formatCancellationQuoteSummary(quote);
  return (
    <Card testID={`orders.cancel-quote.${orderId}`} tone="default">
      <VStack gap="xs">
        <Text variant="secondary">Ước tính phí hủy & hoàn tiền</Text>
        <HStack justify="between" gap="xs">
          <Text variant="caption" tone="muted">
            Đã thanh toán ròng
          </Text>
          <Text variant="caption">{summary.netPaidLabel}</Text>
        </HStack>
        <HStack justify="between" gap="xs">
          <Text variant="caption" tone="muted">
            Phí hủy đơn
          </Text>
          <Text variant="caption">{summary.feeLabel}</Text>
        </HStack>
        <HStack justify="between" gap="xs">
          <Text variant="caption" tone="muted">
            Hoàn lại dự kiến
          </Text>
          <Text variant="secondary">{summary.refundLabel}</Text>
        </HStack>
        {quote.filmReturnRequired ? (
          <Alert
            testID={`orders.cancel-film-return-notice.${orderId}`}
            tone="warning"
            message="Phim đã tại Lab: sau khi hủy, Lab sẽ thực hiện trả phim lại cho bạn."
          />
        ) : null}
      </VStack>
    </Card>
  );
}

function OrderCancelSection({
  orderId,
  isOpen,
  reason,
  onOpen,
  onClose,
  onChangeReason,
  onSuccess,
}: {
  readonly orderId: number;
  readonly isOpen: boolean;
  readonly reason: string;
  readonly onOpen: () => void;
  readonly onClose: () => void;
  readonly onChangeReason: (text: string) => void;
  readonly onSuccess: () => void;
}) {
  const queryClient = useQueryClient();
  const [validationError, setValidationError] = useState<string | null>(null);
  const quoteQuery = useQuery({
    queryKey: filmLinkQueryKeys.orders.cancellationQuote(orderId),
    queryFn: () => filmLinkApi.fetchOrderCancellationQuote(orderId),
    enabled: isOpen,
  });
  const cancelMutation = useMutation({
    mutationFn: (trimmedReason: string) =>
      filmLinkApi.cancelServiceOrder(orderId, { reason: trimmedReason }),
    onSuccess: async () => {
      onSuccess();
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: filmLinkQueryKeys.orders.all }),
        queryClient.invalidateQueries({
          queryKey: filmLinkQueryKeys.orders.cancellationQuote(orderId),
        }),
      ]);
    },
  });

  if (!isOpen) {
    return (
      <Button
        testID={`orders.cancel-open.${orderId}`}
        label="Hủy đơn hàng"
        size="sm"
        variant="outline"
        onPress={() => {
          setValidationError(null);
          onOpen();
        }}
      />
    );
  }

  const isQuoteBlocked = quoteQuery.data?.cancellable === false;

  const handleConfirmCancel = async () => {
    if (isQuoteBlocked) {
      return;
    }
    const err = validateCancelReason(reason);
    if (err) {
      setValidationError(err);
      return;
    }
    setValidationError(null);
    await cancelMutation.mutateAsync(reason.trim()).catch(() => undefined);
  };

  const errorText =
    validationError ?? (cancelMutation.isError ? mapOrderApiError(cancelMutation.error) : null);

  return (
    <Card tone="muted">
      <VStack gap="sm">
        <OrderCancellationQuotePreview
          orderId={orderId}
          quote={quoteQuery.data}
          isLoading={quoteQuery.isPending}
          error={quoteQuery.isError ? quoteQuery.error : null}
        />
        <Input
          testID={`orders.cancel-reason.${orderId}`}
          label="Lý do hủy đơn (10–500 ký tự)"
          value={reason}
          onChangeText={(text) => {
            setValidationError(null);
            onChangeReason(text);
          }}
          placeholder="Ví dụ: Đổi lịch công tác nên chưa gửi cuộn phim tới Lab kịp."
          multiline
        />
        {errorText ? (
          <Alert testID={`orders.cancel-error.${orderId}`} tone="danger" message={errorText} />
        ) : null}
        <HStack gap="xs">
          <Button
            testID={`orders.cancel-submit.${orderId}`}
            label={cancelMutation.isPending ? 'Đang hủy...' : 'Xác nhận hủy'}
            size="sm"
            variant="danger"
            className="flex-1"
            disabled={isQuoteBlocked}
            loading={cancelMutation.isPending}
            onPress={() => void handleConfirmCancel()}
          />
          <Button
            testID={`orders.cancel-close.${orderId}`}
            label="Đóng"
            size="sm"
            variant="ghost"
            onPress={onClose}
          />
        </HStack>
      </VStack>
    </Card>
  );
}

function OrderScheduleChangeSection({ orderId }: { readonly orderId: number }) {
  const queryClient = useQueryClient();
  const [isOpen, setIsOpen] = useState(false);
  const [changeIdText, setChangeIdText] = useState('');
  const [choice, setChoice] = useState<
    typeof ScheduleChangeChoice.WAIT | typeof ScheduleChangeChoice.CANCEL
  >(ScheduleChangeChoice.WAIT);
  const [note, setNote] = useState('');
  const [validationError, setValidationError] = useState<string | null>(null);
  const [submittedNotice, setSubmittedNotice] = useState<string | null>(null);

  const scheduleMutation = useMutation({
    mutationFn: (payload: {
      readonly changeId: number;
      readonly choice: ScheduleChangeChoice;
      readonly note?: string;
    }) =>
      filmLinkApi.answerScheduleChange(orderId, payload.changeId, {
        choice: payload.choice,
        note: payload.note,
      }),
    onSuccess: async () => {
      setSubmittedNotice('Đã gửi phản hồi dời lịch tới Phòng Lab.');
      setChangeIdText('');
      setNote('');
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: filmLinkQueryKeys.orders.all }),
        queryClient.invalidateQueries({ queryKey: filmLinkQueryKeys.orders.detail(orderId) }),
      ]);
    },
  });

  if (!isOpen) {
    return (
      <Button
        testID={`orders.schedule-toggle.${orderId}`}
        label="Phản hồi dời lịch Lab"
        size="sm"
        variant="outline"
        onPress={() => {
          setValidationError(null);
          setSubmittedNotice(null);
          setIsOpen(true);
        }}
      />
    );
  }

  const handleSubmit = async () => {
    const validated = validateScheduleChangeInput(changeIdText, note);
    if (validated.error !== null) {
      setValidationError(validated.error);
      return;
    }
    setValidationError(null);
    setSubmittedNotice(null);
    await scheduleMutation
      .mutateAsync({
        changeId: validated.changeId,
        choice,
        note: validated.note,
      })
      .catch(() => undefined);
  };

  const errorText =
    validationError ?? (scheduleMutation.isError ? mapOrderApiError(scheduleMutation.error) : null);

  return (
    <Card testID={`orders.schedule-card.${orderId}`} tone="muted">
      <VStack gap="sm">
        <Text variant="secondary">Phản hồi đề xuất dời lịch từ Phòng Lab</Text>
        <Input
          testID={`orders.schedule-change-id.${orderId}`}
          label="Mã yêu cầu dời lịch (ID)"
          value={changeIdText}
          onChangeText={(text) => {
            setValidationError(null);
            setSubmittedNotice(null);
            setChangeIdText(text);
          }}
          keyboardType="numeric"
          placeholder="Ví dụ: 12"
        />
        <VStack gap="xs">
          <Text variant="caption" tone="muted">
            Chọn phương án xử lý
          </Text>
          <HStack gap="xs">
            {SCHEDULE_CHANGE_ACTIVE_CHOICES.map((option) => (
              <Button
                key={option.choice}
                testID={`orders.schedule-choice.${option.choice.toLowerCase()}.${orderId}`}
                label={option.label}
                size="sm"
                variant={choice === option.choice ? 'primary' : 'outline'}
                className="flex-1"
                onPress={() => {
                  setValidationError(null);
                  setChoice(option.choice);
                }}
              />
            ))}
            <Button
              testID={`orders.schedule-choice.transfer.${orderId}`}
              label="Chuyển Lab"
              size="sm"
              variant="outline"
              className="flex-1"
              disabled
              onPress={() => undefined}
            />
          </HStack>
          <Text variant="caption" tone="muted">
            Chức năng chuyển sang Lab khác (TRANSFER) hiện đang tạm khóa.
          </Text>
        </VStack>
        <Input
          testID={`orders.schedule-note.${orderId}`}
          label="Ghi chú (tùy chọn, tối đa 300 ký tự)"
          value={note}
          onChangeText={(text) => {
            setValidationError(null);
            setNote(text);
          }}
          multiline
          placeholder="Ví dụ: Đồng ý chờ Lab hoàn thiện thêm 2 ngày."
        />
        {errorText ? (
          <Alert testID={`orders.schedule-error.${orderId}`} tone="danger" message={errorText} />
        ) : null}
        {submittedNotice ? (
          <Alert
            testID={`orders.schedule-success.${orderId}`}
            tone="success"
            message={submittedNotice}
          />
        ) : null}
        <HStack gap="xs">
          <Button
            testID={`orders.schedule-submit.${orderId}`}
            label={scheduleMutation.isPending ? 'Đang gửi...' : 'Gửi phản hồi'}
            size="sm"
            variant="primary"
            className="flex-1"
            loading={scheduleMutation.isPending}
            onPress={() => void handleSubmit()}
          />
          <Button
            testID={`orders.schedule-close.${orderId}`}
            label="Đóng"
            size="sm"
            variant="ghost"
            onPress={() => setIsOpen(false)}
          />
        </HStack>
      </VStack>
    </Card>
  );
}

function OrderExpandedSection({
  orderId,
  isLoading,
  error,
  detail,
  onRetry,
}: {
  readonly orderId: number;
  readonly isLoading: boolean;
  readonly error: unknown;
  readonly detail: ServiceOrderDetailResponse | undefined;
  readonly onRetry: () => void;
}) {
  if (isLoading) {
    return (
      <Text variant="caption" tone="muted">
        Đang tải chi tiết đơn hàng...
      </Text>
    );
  }
  if (error) {
    return (
      <VStack gap="xs">
        <Alert
          testID={`orders.detail-error.${orderId}`}
          tone="danger"
          message={mapOrderApiError(error)}
        />
        <Button
          testID={`orders.detail-retry.${orderId}`}
          label={isSignedUrlExpiredError(error) ? 'Làm mới liên kết ảnh' : 'Thử lại'}
          size="sm"
          variant="outline"
          onPress={onRetry}
        />
      </VStack>
    );
  }
  if (!detail) {
    return null;
  }
  return <OrderDetailContent orderId={orderId} detail={detail} onRefreshSignedUrls={onRetry} />;
}

function OrderLiveSyncBanner({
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

function OrderTopUpBanner({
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

  const detailQuery = useQuery({
    queryKey: filmLinkQueryKeys.orders.detail(order.id),
    queryFn: () => filmLinkApi.fetchServiceOrderDetail(order.id),
    enabled: expanded || order.status === ServiceOrderStatus.AWAITING_TOP_UP,
    staleTime: ORDER_STALE_TIME_MS,
    refetchInterval: (query) =>
      resolveOrderDetailPollInterval({
        status: query.state.data?.status ?? order.status,
        settlementStartedAtMs,
      }),
    refetchIntervalInBackground: false,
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
