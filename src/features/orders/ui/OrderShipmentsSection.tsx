import {
  SHIPMENT_DIRECTION_LABELS,
  SHIPMENT_FEE_PAYER_LABELS,
  SHIPMENT_STATUS_LABELS,
} from '@/shared/domain';
import { formatDateTimeVn, formatVnd } from '@/shared/lib';
import { Alert, Badge, Button, Card, HStack, Text, VStack } from '@/shared/ui';
import { getShipmentStatusBadgeTone, mapOrderApiError } from '../model/orders';
import { useOrderShipmentsQuery } from '../queries/useOrderActionMutations';

function formatRecipientAddress(parts: readonly (string | null | undefined)[]): string | null {
  const cleaned = parts.map((item) => item?.trim() ?? '').filter(Boolean);
  return cleaned.length > 0 ? cleaned.join(', ') : null;
}

export function OrderShipmentsSection({ orderId }: { readonly orderId: number }) {
  const shipmentsQuery = useOrderShipmentsQuery(orderId, true);

  if (shipmentsQuery.isLoading) {
    return (
      <Text variant="caption" tone="muted">
        Đang tải thông tin vận đơn...
      </Text>
    );
  }

  if (shipmentsQuery.isError) {
    return (
      <VStack gap="xs">
        <Alert
          testID="orders.shipments.error"
          tone="danger"
          message={mapOrderApiError(shipmentsQuery.error)}
        />
        <Button
          testID="orders.shipments.retry"
          label="Thử lại"
          size="sm"
          variant="outline"
          onPress={() => void shipmentsQuery.refetch()}
        />
      </VStack>
    );
  }

  const shipments = shipmentsQuery.data ?? [];
  if (shipments.length === 0) {
    return null;
  }

  return (
    <VStack testID="orders.shipments.section" gap="xs">
      <Text variant="heading">Vận đơn giao nhận</Text>
      {shipments.map((shipment) => {
        const feeValue = shipment.actualFeeVnd ?? shipment.estimatedFeeVnd;
        const recipientAddress = formatRecipientAddress([
          shipment.recipientAddressLine,
          shipment.recipientDistrict,
          shipment.recipientProvince,
        ]);
        const sortedEvents = [...shipment.events].sort(
          (a, b) => Date.parse(a.occurredAt) - Date.parse(b.occurredAt),
        );

        return (
          <Card key={`shipment-${shipment.id}`} tone="muted">
            <VStack gap="xs">
              <HStack justify="between" align="center" gap="xs" className="flex-wrap">
                <Text variant="secondary" className="font-semibold">
                  {SHIPMENT_DIRECTION_LABELS[shipment.direction]}
                </Text>
                <Badge
                  label={SHIPMENT_STATUS_LABELS[shipment.status]}
                  tone={getShipmentStatusBadgeTone(shipment.status)}
                />
              </HStack>

              <Text variant="caption" tone="secondary" mono>
                {shipment.providerOrderCode
                  ? `${shipment.provider} · ${shipment.providerOrderCode}`
                  : shipment.provider}
              </Text>

              {feeValue !== null ? (
                <Text variant="caption" tone="muted">
                  {`Phí vận chuyển: ${formatVnd(feeValue)}`}
                  {shipment.feePayer
                    ? ` · Người trả: ${SHIPMENT_FEE_PAYER_LABELS[shipment.feePayer]}`
                    : ''}
                </Text>
              ) : null}

              {recipientAddress ? (
                <Text variant="caption" tone="muted">
                  {`Địa chỉ: ${recipientAddress}`}
                  {shipment.recipientPhone ? ` · ${shipment.recipientPhone}` : ''}
                </Text>
              ) : null}

              {sortedEvents.length > 0 ? (
                <VStack gap="none" className="pt-1">
                  <Text variant="caption" tone="secondary" className="font-semibold">
                    Lịch sử trạng thái vận đơn
                  </Text>
                  {sortedEvents.map((event) => (
                    <Text key={`event-${event.id}`} variant="caption" tone="muted">
                      {`• ${SHIPMENT_STATUS_LABELS[event.status]} · ${formatDateTimeVn(event.occurredAt)}`}
                    </Text>
                  ))}
                </VStack>
              ) : null}
            </VStack>
          </Card>
        );
      })}
    </VStack>
  );
}
