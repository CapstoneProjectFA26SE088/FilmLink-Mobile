import type { OrderProgressBlockedResponse, OrderStageRecord } from '@/shared/api';
import { PROCESSING_STAGE_LABELS } from '@/shared/domain';
import { Alert, Button, FilmStrip, type FilmStripStep, Text, VStack } from '@/shared/ui';
import { mapOrderApiError } from '../model/orders';

function formatAdminReversionMessage(stages: readonly OrderStageRecord[]): string {
  const details = stages.map((stage) => {
    const label = PROCESSING_STAGE_LABELS[stage.stage];
    return stage.note ? `${label} (${stage.note})` : label;
  });
  return `Quản trị viên đã hoàn tác bước xử lý: ${details.join(', ')}.`;
}

export function OrderProgressTreeCard({
  orderId,
  steps,
  halted = false,
  blocked = null,
  adminReversionStages = [],
  error = null,
  onRetry,
}: {
  readonly orderId: number;
  readonly steps: readonly FilmStripStep[];
  readonly halted?: boolean;
  readonly blocked?: OrderProgressBlockedResponse | null;
  readonly adminReversionStages?: readonly OrderStageRecord[];
  readonly error?: unknown;
  readonly onRetry?: () => void;
}) {
  return (
    <VStack testID={`orders.progress.${orderId}`} gap="xs">
      <Text variant="secondary" className="font-semibold">
        Tiến độ xử lý
      </Text>

      {blocked ? (
        <Alert
          testID={`orders.progress.blocked.${orderId}`}
          tone="danger"
          message={`Đơn đang tạm dừng: ${blocked.reason}`}
        />
      ) : null}

      {adminReversionStages.length > 0 ? (
        <Alert
          testID={`orders.progress.reversion.${orderId}`}
          tone="warning"
          message={formatAdminReversionMessage(adminReversionStages)}
        />
      ) : null}

      <FilmStrip testID={`orders.film-strip.${orderId}`} steps={steps} halted={halted} />

      {error ? (
        <VStack gap="xs">
          <Alert
            testID={`orders.progress.error.${orderId}`}
            tone="danger"
            message={mapOrderApiError(error)}
          />
          {onRetry ? (
            <Button
              testID={`orders.progress.retry.${orderId}`}
              label="Thử lại"
              size="sm"
              variant="outline"
              onPress={onRetry}
            />
          ) : null}
        </VStack>
      ) : null}
    </VStack>
  );
}
