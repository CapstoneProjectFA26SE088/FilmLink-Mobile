import type { ServiceOrderDetailResponse } from '@/shared/api';
import { formatDateVn } from '@/shared/lib';
import { Alert, Badge, Button, Card, FilmStrip, HStack, Icon, Text, VStack } from '@/shared/ui';
import {
  buildOrderHeadline,
  buildOrderJourney,
  buildOrderStageTimeline,
  computeOrderProgressPct,
  isOrderHalted,
  isSignedUrlExpiredError,
  mapOrderApiError,
  type OrderStageTimelineItem,
} from '../model/orders';
import {
  OrderHandoversSection,
  OrderPrintLinesSection,
  OrderRollsSection,
} from './OrderMediaSections';
import { OrderProgressTreeCard } from './OrderProgressTreeCard';
import { OrderReviewSection } from './OrderReviewSection';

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
      <OrderProgressTreeCard orderId={orderId} />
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

export function OrderExpandedSection({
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
