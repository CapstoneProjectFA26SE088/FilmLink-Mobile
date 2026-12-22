import { useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import {
  filmLinkApi,
  filmLinkQueryKeys,
  ORDER_STALE_TIME_MS,
  type OrderProgressStageResponse,
  type OrderProgressStepResponse,
} from '@/shared/api';
import {
  FILM_ROLL_STATUS_LABELS,
  OrderProgressState,
  OrderProgressStepCode,
} from '@/shared/domain';
import { formatDateTimeVn } from '@/shared/lib';
import {
  Alert,
  Badge,
  type BadgeTone,
  Button,
  Card,
  HStack,
  Icon,
  Text,
  VStack,
} from '@/shared/ui';
import { mapOrderApiError } from '../model/orders';

function resolveStepIconName(
  state: OrderProgressState,
): 'checkmark-circle' | 'ellipse' | 'ellipse-outline' | 'remove-circle-outline' | 'close-circle' {
  switch (state) {
    case OrderProgressState.DONE:
      return 'checkmark-circle';
    case OrderProgressState.CURRENT:
      return 'ellipse';
    case OrderProgressState.SKIPPED:
      return 'remove-circle-outline';
    case OrderProgressState.CANCELLED:
      return 'close-circle';
    default:
      return 'ellipse-outline';
  }
}

function resolveStepTone(state: OrderProgressState): 'success' | 'brand' | 'muted' | 'danger' {
  switch (state) {
    case OrderProgressState.DONE:
      return 'success';
    case OrderProgressState.CURRENT:
      return 'brand';
    case OrderProgressState.CANCELLED:
      return 'danger';
    default:
      return 'muted';
  }
}

function resolveStepBadge(state: OrderProgressState): {
  readonly label: string;
  readonly tone: BadgeTone;
} {
  switch (state) {
    case OrderProgressState.DONE:
      return { label: 'Xong', tone: 'success' };
    case OrderProgressState.CURRENT:
      return { label: 'Hiện tại', tone: 'brand' };
    case OrderProgressState.SKIPPED:
      return { label: 'Bỏ qua', tone: 'neutral' };
    case OrderProgressState.CANCELLED:
      return { label: 'Đã hủy', tone: 'danger' };
    default:
      return { label: 'Sắp tới', tone: 'neutral' };
  }
}

function ProgressStageRow({ stage }: { readonly stage: OrderProgressStageResponse }) {
  const tone = resolveStepTone(stage.state);
  return (
    <HStack justify="between" align="center" gap="sm" className="pl-5">
      <HStack gap="xs" align="center" className="flex-1 min-w-0">
        <Icon name={resolveStepIconName(stage.state)} size="xs" tone={tone} />
        <Text variant="caption" tone={tone} className="flex-1 min-w-0">
          {stage.label}
        </Text>
      </HStack>
      {stage.at ? (
        <Text variant="caption" tone="muted">
          {formatDateTimeVn(stage.at)}
        </Text>
      ) : null}
    </HStack>
  );
}

function ProgressStepRow({
  orderId,
  step,
}: {
  readonly orderId: number;
  readonly step: OrderProgressStepResponse;
}) {
  const tone = resolveStepTone(step.state);
  const badge = resolveStepBadge(step.state);
  const timestamp = step.state === OrderProgressState.DONE ? step.at : step.dueAt;
  const timestampPrefix = step.state === OrderProgressState.DONE ? '' : 'Hạn ';
  const showChildren = step.code === OrderProgressStepCode.PROCESSING && step.children.length > 0;

  return (
    <VStack testID={`orders.progress.step.${orderId}.${step.code}`} gap="xs">
      <HStack justify="between" align="center" gap="xs" className="flex-wrap">
        <HStack gap="xs" align="center" className="flex-1 min-w-0">
          <Icon name={resolveStepIconName(step.state)} size="xs" tone={tone} />
          <Text variant="secondary" tone={tone} className="flex-1 min-w-0">
            {step.label}
          </Text>
        </HStack>
        <HStack gap="xs" align="center">
          {step.overdue ? <Badge label="Quá hạn" tone="danger" /> : null}
          <Badge label={badge.label} tone={badge.tone} />
        </HStack>
      </HStack>
      {step.note ? (
        <Text variant="caption" tone="muted" className="pl-5">
          {step.note}
        </Text>
      ) : null}
      {timestamp ? (
        <Text variant="caption" tone="muted" className="pl-5">
          {`${timestampPrefix}${formatDateTimeVn(timestamp)}`}
        </Text>
      ) : null}
      {showChildren ? (
        <VStack gap="xs" className="pt-1">
          {step.children.map((stage) => (
            <ProgressStageRow key={stage.code} stage={stage} />
          ))}
        </VStack>
      ) : null}
    </VStack>
  );
}

export function OrderProgressTreeCard({ orderId }: { readonly orderId: number }) {
  const [expanded, setExpanded] = useState(false);

  const progressQuery = useQuery({
    queryKey: filmLinkQueryKeys.orders.progress(orderId),
    queryFn: () => filmLinkApi.fetchServiceOrderProgress(orderId),
    enabled: expanded,
    staleTime: ORDER_STALE_TIME_MS,
  });

  const data = progressQuery.data;

  return (
    <Card testID={`orders.progress.${orderId}`} tone="muted" className="p-3">
      <VStack gap="sm">
        <HStack justify="between" align="center" gap="xs">
          <Text variant="secondary" className="flex-1 min-w-0">
            Cây tiến trình 9 bước
          </Text>
          <Button
            testID={`orders.progress.toggle.${orderId}`}
            label={expanded ? 'Thu gọn' : 'Xem chi tiết'}
            size="sm"
            variant="ghost"
            onPress={() => setExpanded((prev) => !prev)}
          />
        </HStack>

        {expanded && progressQuery.isLoading ? (
          <Text testID={`orders.progress.loading.${orderId}`} variant="caption" tone="muted">
            Đang tải cây tiến trình đơn hàng...
          </Text>
        ) : null}

        {expanded && progressQuery.isError ? (
          <VStack gap="xs">
            <Alert
              testID={`orders.progress.error.${orderId}`}
              tone="danger"
              message={mapOrderApiError(progressQuery.error)}
            />
            <Button
              testID={`orders.progress.retry.${orderId}`}
              label="Thử lại"
              size="sm"
              variant="outline"
              onPress={() => void progressQuery.refetch()}
            />
          </VStack>
        ) : null}

        {expanded && data ? (
          <VStack gap="sm">
            {data.blocked ? (
              <Alert
                testID={`orders.progress.blocked.${orderId}`}
                tone="danger"
                message={`Đơn đang tạm dừng: ${data.blocked.reason}`}
              />
            ) : null}

            <VStack gap="sm">
              {data.steps.map((step) => (
                <ProgressStepRow key={step.code} orderId={orderId} step={step} />
              ))}
            </VStack>

            {data.rolls.length > 0 ? (
              <VStack gap="xs" className="pt-1">
                <Text variant="caption" tone="secondary">
                  Tiến độ từng cuộn phim
                </Text>
                {data.rolls.map((roll) => (
                  <HStack
                    key={`${roll.displayName}-${roll.status}-${roll.previewCount}`}
                    justify="between"
                    align="center"
                    gap="xs"
                    className="flex-wrap"
                  >
                    <Text variant="caption" className="flex-1 min-w-0">
                      {roll.displayName}
                    </Text>
                    <Text variant="caption" tone="muted">
                      {`${FILM_ROLL_STATUS_LABELS[roll.status]} · ${roll.previewCount} ảnh xem trước`}
                    </Text>
                  </HStack>
                ))}
              </VStack>
            ) : null}
          </VStack>
        ) : null}
      </VStack>
    </Card>
  );
}
