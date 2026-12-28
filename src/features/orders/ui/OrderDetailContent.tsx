import { useQuery } from '@tanstack/react-query';
import {
  filmLinkApi,
  filmLinkQueryKeys,
  ORDER_STALE_TIME_MS,
  type ServiceOrderDetailResponse,
} from '@/shared/api';
import { Alert, Badge, Button, Card, HStack, Text, VStack } from '@/shared/ui';
import {
  buildOrderHeadline,
  buildOrderJourney,
  buildProgressFilmStripSteps,
  extractAdminReversionStages,
  isOrderHalted,
  isSignedUrlExpiredError,
  mapOrderApiError,
} from '../model/orders';
import {
  OrderHandoversSection,
  OrderPrintLinesSection,
  OrderRollsSection,
} from './OrderMediaSections';
import { OrderProgressTreeCard } from './OrderProgressTreeCard';
import { OrderShipmentsSection } from './OrderShipmentsSection';

export function OrderDetailContent({
  orderId,
  detail,
  onRefreshSignedUrls,
}: {
  readonly orderId: number;
  readonly detail: ServiceOrderDetailResponse;
  readonly onRefreshSignedUrls: () => void;
}) {
  const progressQuery = useQuery({
    queryKey: filmLinkQueryKeys.orders.progress(orderId),
    queryFn: () => filmLinkApi.fetchServiceOrderProgress(orderId),
    staleTime: ORDER_STALE_TIME_MS,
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
  const adminReversionStages = extractAdminReversionStages(detail.stages);
  const fallbackSteps = buildOrderJourney({
    status: detail.status,
    paymentMethod: detail.paymentMethod,
    stages: detail.stages,
    createdAt: detail.createdAt,
    acceptedAt: detail.acceptedAt,
    deliveredAt: detail.deliveredAt,
  });
  const progressData = progressQuery.data;
  const filmStripSteps =
    progressData && progressData.steps.length > 0
      ? buildProgressFilmStripSteps(orderId, progressData.steps)
      : fallbackSteps;
  const halted = isOrderHalted(detail.status) || Boolean(progressData?.blocked);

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
      <OrderProgressTreeCard
        orderId={orderId}
        steps={filmStripSteps}
        halted={halted}
        blocked={progressData?.blocked ?? null}
        adminReversionStages={adminReversionStages}
        error={progressQuery.isError ? progressQuery.error : null}
        onRetry={() => void progressQuery.refetch()}
      />
      <OrderRollsSection
        rolls={detail.rolls}
        progressRolls={progressData?.rolls}
        onRefreshSignedUrls={onRefreshSignedUrls}
      />
      <OrderPrintLinesSection
        printLines={detail.printLines}
        printSubtotalVnd={detail.printSubtotalVnd}
      />
      <OrderHandoversSection
        orderId={orderId}
        handovers={detail.handovers}
        onRefreshSignedUrls={onRefreshSignedUrls}
      />
      <OrderShipmentsSection orderId={orderId} />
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
