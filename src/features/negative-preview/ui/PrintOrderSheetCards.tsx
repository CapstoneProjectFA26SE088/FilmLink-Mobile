import type {
  LabPrintPriceTierResponse,
  PreviewPrintOrderQuoteResponse,
  PrintSizeResponse,
  PublicFilmLabSummaryResponse,
} from '@/shared/api';
import {
  HANDOVER_METHOD_LABELS,
  HandoverMethod,
  PAYMENT_METHOD_LABELS,
  PaymentMethod,
  type PrintOrderDraft,
} from '@/shared/domain';
import { formatDateTimeVn, formatVnd } from '@/shared/lib';
import {
  Badge,
  Button,
  Card,
  FilterChipGroup,
  HStack,
  Input,
  SegmentedControl,
  Text,
  VStack,
} from '@/shared/ui';
import {
  clampPrintQuantity,
  mapNegativePreviewApiError,
  PRINT_ADDRESS_MAX_LENGTH,
  PRINT_DISTRICT_MAX_LENGTH,
  PRINT_PROVINCE_MAX_LENGTH,
  PRINT_QUANTITY_MAX,
  PRINT_QUANTITY_MIN,
  resolvePrintUnitPriceVnd,
} from '../model/negative-preview';

export function PrintLabSelectorCard({
  labs,
  isLoading,
  error,
  selectedLabId,
  onSelectLab,
}: {
  readonly labs: readonly PublicFilmLabSummaryResponse[];
  readonly isLoading: boolean;
  readonly error: unknown;
  readonly selectedLabId: number | null;
  readonly onSelectLab: (labId: number) => void;
}) {
  return (
    <Card testID="neg-preview.print-lab">
      <VStack gap="xs">
        <Text variant="heading">1. Chọn Phòng Lab thực hiện</Text>
        {isLoading ? (
          <Text variant="caption" tone="muted">
            Đang tải danh sách Phòng Lab...
          </Text>
        ) : null}
        {error ? (
          <Text variant="caption" tone="danger">
            {mapNegativePreviewApiError(error)}
          </Text>
        ) : null}
        {labs.length > 0 ? (
          <FilterChipGroup<string>
            testIDPrefix="neg-preview.print-lab-opt"
            options={labs.map((lab) => ({
              value: String(lab.id),
              label: lab.labName,
            }))}
            value={selectedLabId !== null ? String(selectedLabId) : ''}
            onChange={(val) => onSelectLab(Number(val))}
          />
        ) : null}
      </VStack>
    </Card>
  );
}

export function PrintSizeSelectorCard({
  supportedSizes,
  priceTiers,
  isLoading,
  error,
  selectedLabId,
  selectedSizeId,
  quantity,
  onSelectSize,
}: {
  readonly supportedSizes: readonly PrintSizeResponse[];
  readonly priceTiers: readonly LabPrintPriceTierResponse[];
  readonly isLoading: boolean;
  readonly error: unknown;
  readonly selectedLabId: number | null;
  readonly selectedSizeId: number | null;
  readonly quantity: number;
  readonly onSelectSize: (sizeId: number) => void;
}) {
  const selectedUnitPrice =
    selectedLabId !== null && selectedSizeId !== null
      ? resolvePrintUnitPriceVnd(priceTiers, selectedSizeId, quantity)
      : null;

  return (
    <Card testID="neg-preview.print-size">
      <VStack gap="xs">
        <Text variant="heading">2. Chọn khổ ảnh in</Text>
        {isLoading ? (
          <Text variant="caption" tone="muted">
            Đang tải bảng giá và khổ ảnh hỗ trợ...
          </Text>
        ) : null}
        {error ? (
          <Text variant="caption" tone="danger">
            {mapNegativePreviewApiError(error)}
          </Text>
        ) : null}
        {!isLoading && supportedSizes.length === 0 ? (
          <Text variant="caption" tone="muted">
            Phòng Lab này chưa cấu hình khổ ảnh in hỗ trợ.
          </Text>
        ) : null}
        {supportedSizes.length > 0 ? (
          <FilterChipGroup<string>
            testIDPrefix="neg-preview.print-size-opt"
            options={supportedSizes.map((size) => {
              const tierPrice =
                selectedLabId !== null
                  ? resolvePrintUnitPriceVnd(priceTiers, size.id, quantity)
                  : null;
              return {
                value: String(size.id),
                label:
                  tierPrice !== null
                    ? `${size.code} (${size.displayName}) · ${formatVnd(tierPrice)}`
                    : `${size.code} (${size.displayName})`,
              };
            })}
            value={selectedSizeId !== null ? String(selectedSizeId) : ''}
            onChange={(val) => onSelectSize(Number(val))}
          />
        ) : null}
        {selectedUnitPrice !== null ? (
          <Text variant="caption" tone="brand">
            Đơn giá bậc số lượng {quantity}: {formatVnd(selectedUnitPrice)}/tấm
          </Text>
        ) : null}
      </VStack>
    </Card>
  );
}

export function PrintQuantityAndOptionsCard({
  draft,
  onUpdate,
}: {
  readonly draft: PrintOrderDraft;
  readonly onUpdate: (patch: Partial<PrintOrderDraft>) => void;
}) {
  return (
    <Card>
      <VStack gap="sm">
        <HStack justify="between" align="center" gap="xs" className="flex-wrap">
          <Text variant="heading" className="min-w-0 shrink">
            3. Số lượng ảnh ({PRINT_QUANTITY_MIN}–{PRINT_QUANTITY_MAX})
          </Text>
          <HStack gap="xs" align="center">
            <Button
              testID="neg-preview.print-qty-dec"
              label="-"
              size="sm"
              variant="outline"
              disabled={draft.quantity <= PRINT_QUANTITY_MIN}
              onPress={() => onUpdate({ quantity: clampPrintQuantity(draft.quantity - 1) })}
            />
            <Badge label={`${draft.quantity} tấm`} tone="brand" />
            <Button
              testID="neg-preview.print-qty-inc"
              label="+"
              size="sm"
              variant="outline"
              disabled={draft.quantity >= PRINT_QUANTITY_MAX}
              onPress={() => onUpdate({ quantity: clampPrintQuantity(draft.quantity + 1) })}
            />
          </HStack>
        </HStack>

        <FilterChipGroup<HandoverMethod>
          testIDPrefix="neg-preview.print-handover"
          label="4. Hình thức nhận ảnh in"
          options={[
            {
              value: HandoverMethod.SELF_DROP_OFF,
              label: HANDOVER_METHOD_LABELS[HandoverMethod.SELF_DROP_OFF],
            },
            {
              value: HandoverMethod.PICKUP,
              label: HANDOVER_METHOD_LABELS[HandoverMethod.PICKUP],
            },
            {
              value: HandoverMethod.PARCEL_SHIPPING,
              label: HANDOVER_METHOD_LABELS[HandoverMethod.PARCEL_SHIPPING],
            },
          ]}
          value={draft.filmHandoverMethod}
          onChange={(filmHandoverMethod) => onUpdate({ filmHandoverMethod })}
        />

        <SegmentedControl<PrintOrderDraft['paymentMethod']>
          testIDPrefix="neg-preview.print-payment"
          options={[
            {
              value: PaymentMethod.PAY_AT_LAB,
              label: PAYMENT_METHOD_LABELS[PaymentMethod.PAY_AT_LAB],
            },
            {
              value: PaymentMethod.ONLINE,
              label: PAYMENT_METHOD_LABELS[PaymentMethod.ONLINE],
            },
          ]}
          value={draft.paymentMethod}
          onChange={(paymentMethod) => onUpdate({ paymentMethod })}
        />
      </VStack>
    </Card>
  );
}

export function PrintQuoteSummaryCard({
  quote,
}: {
  readonly quote: PreviewPrintOrderQuoteResponse;
}) {
  return (
    <Card testID="neg-preview.print-quote-summary" tone="muted">
      <VStack gap="xs">
        <Text variant="heading">Báo giá đơn in ảnh</Text>
        <HStack justify="between" align="center" gap="xs" className="flex-wrap">
          <Text variant="caption" tone="secondary" className="min-w-0 shrink">
            Khổ {quote.printSizeCode} ({quote.printSizeName}) × {quote.quantity}
          </Text>
          <Text variant="caption">{formatVnd(quote.unitPriceVnd)}/tấm</Text>
        </HStack>
        <HStack justify="between" align="center" gap="xs" className="flex-wrap">
          <Text variant="caption" tone="secondary" className="min-w-0 shrink">
            Tiền in ảnh
          </Text>
          <Text variant="caption">{formatVnd(quote.printSubtotalVnd)}</Text>
        </HStack>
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
        {quote.expectedReturnAt ? (
          <Text variant="caption" tone="muted">
            Dự kiến hoàn thành: {formatDateTimeVn(quote.expectedReturnAt)}
          </Text>
        ) : null}
      </VStack>
    </Card>
  );
}

export function HandoverAddressFields({
  draft,
  onUpdate,
}: {
  readonly draft: PrintOrderDraft;
  readonly onUpdate: (patch: Partial<PrintOrderDraft>) => void;
}) {
  if (draft.filmHandoverMethod === HandoverMethod.SELF_DROP_OFF) {
    return null;
  }

  return (
    <Card tone="muted">
      <VStack gap="sm">
        <Text variant="heading">Thông tin giao nhận ảnh in</Text>
        <Input
          testID="neg-preview.print-address"
          label="Địa chỉ nhận ảnh"
          required
          value={draft.customerAddressLine}
          onChangeText={(customerAddressLine) =>
            onUpdate({
              customerAddressLine: customerAddressLine.slice(0, PRINT_ADDRESS_MAX_LENGTH),
            })
          }
          placeholder="Số nhà, tên đường..."
        />
        <Input
          testID="neg-preview.print-district"
          label="Quận / Huyện"
          required
          value={draft.customerDistrict}
          onChangeText={(customerDistrict) =>
            onUpdate({ customerDistrict: customerDistrict.slice(0, PRINT_DISTRICT_MAX_LENGTH) })
          }
          placeholder="Ví dụ: Quận 1"
        />
        <Input
          testID="neg-preview.print-province"
          label="Tỉnh / Thành phố"
          required
          value={draft.customerProvince}
          onChangeText={(customerProvince) =>
            onUpdate({ customerProvince: customerProvince.slice(0, PRINT_PROVINCE_MAX_LENGTH) })
          }
          placeholder="Ví dụ: TP. Hồ Chí Minh"
        />
        <Input
          testID="neg-preview.print-phone"
          label="Số điện thoại liên hệ"
          required
          keyboardType="phone-pad"
          value={draft.customerPhone}
          onChangeText={(customerPhone) => onUpdate({ customerPhone })}
          placeholder="0901234567"
        />
      </VStack>
    </Card>
  );
}
