import type { ServiceOrderQuoteResponse } from '@/shared/api';
import { formatDateTimeVn, formatVnd } from '@/shared/lib';
import { Alert, Card, Checkbox, FilterChipGroup, HStack, Input, Text, VStack } from '@/shared/ui';
import {
  buildPickupWindowRange,
  type LiveBookingDraft,
  type LiveBookingRollDraft,
  type QuoteRollWarningSummary,
} from '../model/services';
import { AddressAutocompleteField } from './AddressAutocompleteField';

export function PickupFieldsSection({
  draft,
  onUpdateDraft,
}: {
  readonly draft: LiveBookingDraft;
  readonly onUpdateDraft: (updater: (prev: LiveBookingDraft) => LiveBookingDraft) => void;
}) {
  return (
    <Card tone="muted">
      <VStack gap="sm">
        <Text variant="secondary">Thông tin lấy phim tận nơi</Text>
        <AddressAutocompleteField
          testIDPrefix="services.geocoding.pickup"
          label="Tìm nhanh địa chỉ (tự điền quận/tỉnh)"
          onSelectAddress={(applied) =>
            onUpdateDraft((prev) => ({
              ...prev,
              customerAddressLine: applied.customerAddressLine,
              customerDistrict: applied.customerDistrict || prev.customerDistrict,
              customerProvince: applied.customerProvince || prev.customerProvince,
            }))
          }
        />
        <Input
          testID="services.booking.pickup-address"
          label="Địa chỉ nhận phim"
          required
          value={draft.customerAddressLine}
          onChangeText={(customerAddressLine) =>
            onUpdateDraft((prev) => ({ ...prev, customerAddressLine }))
          }
          placeholder="42 Nguyễn Huệ"
        />
        <Input
          testID="services.booking.pickup-district"
          label="Quận / Huyện"
          required
          value={draft.customerDistrict}
          onChangeText={(customerDistrict) =>
            onUpdateDraft((prev) => ({ ...prev, customerDistrict }))
          }
          placeholder="Quận 1"
        />
        <Input
          testID="services.booking.pickup-province"
          label="Tỉnh / Thành phố"
          required
          value={draft.customerProvince}
          onChangeText={(customerProvince) =>
            onUpdateDraft((prev) => ({ ...prev, customerProvince }))
          }
          placeholder="TP.HCM"
        />
        <Input
          testID="services.booking.pickup-phone"
          label="Số điện thoại liên hệ"
          required
          value={draft.customerPhone}
          onChangeText={(customerPhone) => onUpdateDraft((prev) => ({ ...prev, customerPhone }))}
          keyboardType="phone-pad"
          placeholder="0908123456"
        />
        <FilterChipGroup
          testIDPrefix="services.booking.pickup-preset"
          label="Chọn nhanh khung giờ lấy phim"
          options={[
            { value: 'MORNING', label: 'Sáng mai (09:00–12:00)' },
            { value: 'AFTERNOON', label: 'Chiều mai (14:00–17:00)' },
          ]}
          value=""
          onChange={(preset) => {
            const range = buildPickupWindowRange(preset === 'AFTERNOON' ? 'AFTERNOON' : 'MORNING');
            onUpdateDraft((prev) => ({
              ...prev,
              pickupWindowStartAt: range.startAt,
              pickupWindowEndAt: range.endAt,
            }));
          }}
        />
        <Input
          testID="services.booking.pickup-start"
          label="Thời gian bắt đầu (ISO)"
          value={draft.pickupWindowStartAt}
          onChangeText={(pickupWindowStartAt) =>
            onUpdateDraft((prev) => ({ ...prev, pickupWindowStartAt }))
          }
          autoCapitalize="none"
          placeholder="2026-11-23T09:00:00+07:00"
        />
        <Input
          testID="services.booking.pickup-end"
          label="Thời gian kết thúc (ISO)"
          value={draft.pickupWindowEndAt}
          onChangeText={(pickupWindowEndAt) =>
            onUpdateDraft((prev) => ({ ...prev, pickupWindowEndAt }))
          }
          autoCapitalize="none"
          placeholder="2026-11-23T12:00:00+07:00"
        />
      </VStack>
    </Card>
  );
}

function QuoteRollWarningsSection({
  warningSummary,
  rolls,
  onToggleCrossProcess,
}: {
  readonly warningSummary: QuoteRollWarningSummary;
  readonly rolls: readonly LiveBookingRollDraft[];
  readonly onToggleCrossProcess: (index: number, checked: boolean) => void;
}) {
  const rollSeqs = Object.keys(warningSummary.warningsByRollSequence)
    .map(Number)
    .sort((a, b) => a - b);
  if (rollSeqs.length === 0) {
    return null;
  }

  return (
    <VStack gap="xs" testID="services.booking.warnings">
      {rollSeqs.map((seq) => {
        const warnings = warningSummary.warningsByRollSequence[seq] ?? [];
        const rollIdx = seq - 1;
        const rollDraft = rolls[rollIdx];
        const hasCrossProcess = warnings.some((w) => w.code === 'CROSS_PROCESS');
        return (
          <VStack key={seq} gap="xs">
            {warnings.map((warning) => (
              <Alert
                key={`${seq}-${warning.code}`}
                testID={`services.booking.roll.${rollIdx}.warning.${warning.code}`}
                tone={warning.code === 'INCOMPATIBLE_PROCESS' ? 'danger' : 'warning'}
                message={`Cuộn #${seq}: ${warning.message}`}
              />
            ))}
            {hasCrossProcess && rollDraft ? (
              <Checkbox
                testID={`services.booking.roll.${rollIdx}.cross-process-confirm`}
                checked={rollDraft.crossProcessConfirmed}
                accessibilityLabel={`Tôi xác nhận tráng chéo quy trình cho Cuộn #${seq}`}
                onToggle={() => onToggleCrossProcess(rollIdx, !rollDraft.crossProcessConfirmed)}
              >
                <Text variant="caption" tone="secondary">
                  {`Tôi xác nhận tráng chéo quy trình cho Cuộn #${seq}`}
                </Text>
              </Checkbox>
            ) : null}
          </VStack>
        );
      })}
    </VStack>
  );
}

export function QuoteSummaryCard({
  quote,
  warningSummary,
  rolls,
  onToggleCrossProcess,
}: {
  readonly quote: ServiceOrderQuoteResponse;
  readonly warningSummary: QuoteRollWarningSummary;
  readonly rolls: readonly LiveBookingRollDraft[];
  readonly onToggleCrossProcess: (index: number, checked: boolean) => void;
}) {
  return (
    <Card testID="services.booking.quote-summary" tone="muted">
      <VStack gap="xs">
        <HStack justify="between" align="center" gap="xs" className="flex-wrap">
          <Text variant="caption" tone="secondary" className="min-w-0 shrink">
            Tạm tính ({quote.rolls.length} cuộn)
          </Text>
          <Text variant="caption">{formatVnd(quote.subtotalVnd)}</Text>
        </HStack>
        {quote.expressSurchargeVnd > 0 ? (
          <HStack justify="between" align="center" gap="xs" className="flex-wrap">
            <Text variant="caption" tone="brand" className="min-w-0 shrink">
              Phụ phí Ưu tiên (Express)
            </Text>
            <Text variant="caption" tone="brand">
              {formatVnd(quote.expressSurchargeVnd)}
            </Text>
          </HStack>
        ) : null}
        {quote.printLines.map((line) => (
          <HStack
            key={`${line.printSizeId}-${line.rollSequence ?? 'all'}-${line.quantity}-${line.amountVnd}`}
            justify="between"
            align="center"
            gap="xs"
            className="flex-wrap"
          >
            <Text variant="caption" tone="secondary" className="min-w-0 shrink">
              In {line.code} × {line.quantity}
              {line.rollSequence ? ` (Cuộn #${line.rollSequence})` : ''}
            </Text>
            <Text variant="caption">{formatVnd(line.amountVnd)}</Text>
          </HStack>
        ))}
        {quote.printSubtotalVnd > 0 ? (
          <HStack justify="between" align="center" gap="xs" className="flex-wrap">
            <Text variant="caption" tone="secondary" className="min-w-0 shrink">
              Tổng tiền in ảnh
            </Text>
            <Text variant="caption">{formatVnd(quote.printSubtotalVnd)}</Text>
          </HStack>
        ) : null}
        <HStack justify="between" align="center" gap="xs" className="flex-wrap">
          <Text variant="caption" tone="secondary" className="min-w-0 shrink">
            Phí giao nhận
          </Text>
          <Text variant="caption">{formatVnd(quote.deliveryFeeVnd)}</Text>
        </HStack>
        <HStack
          justify="between"
          align="center"
          gap="xs"
          className="flex-wrap pt-1 border-t border-border"
        >
          <Text variant="heading" className="min-w-0 shrink">
            Tổng ước tính
          </Text>
          <Text variant="title" tone="brand">
            {formatVnd(quote.estimatedTotalVnd)}
          </Text>
        </HStack>
        <Text variant="caption" tone="muted">
          Dự kiến trả: {formatDateTimeVn(quote.expectedReturnAt)}
        </Text>
        <QuoteRollWarningsSection
          warningSummary={warningSummary}
          rolls={rolls}
          onToggleCrossProcess={onToggleCrossProcess}
        />
      </VStack>
    </Card>
  );
}
