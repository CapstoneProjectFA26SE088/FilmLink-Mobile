import { useQuery } from '@tanstack/react-query';
import {
  CATALOG_STALE_TIME_MS,
  filmLinkApi,
  filmLinkQueryKeys,
  type PrintSizeResponse,
  type PublicPrintSizePrice,
} from '@/shared/api';
import { formatVnd } from '@/shared/lib';
import { Badge, Button, Card, FilterChipGroup, HStack, Text, VStack } from '@/shared/ui';
import {
  clampPrintQuantity,
  type LiveBookingPrintLineDraft,
  MAX_PRINT_LINES_PER_ORDER,
  resolvePrintTierUnitPrice,
} from '../model/services';

function formatRollScopeLabel(rollSequence: number | null): string {
  return rollSequence === null ? 'In cho cả đơn' : `Cuộn #${rollSequence}`;
}

function resolveSizeDimensionsText(
  printSizeId: number,
  activeSizes: readonly PrintSizeResponse[],
): string | null {
  const matched = activeSizes.find((item) => item.id === printSizeId);
  return matched ? `${matched.widthMm}×${matched.heightMm} mm` : null;
}

function buildRollScopeOptions(rollCount: number) {
  return [
    { value: 'ALL', label: 'Cả đơn' },
    ...Array.from({ length: rollCount }, (_, idx) => ({
      value: String(idx + 1),
      label: `Cuộn #${idx + 1}`,
    })),
  ];
}

function PrintLineRowCard({
  index,
  line,
  availableSizes,
  activeSizes,
  rollCount,
  onUpdateLine,
  onRemoveLine,
}: {
  readonly index: number;
  readonly line: LiveBookingPrintLineDraft;
  readonly availableSizes: readonly PublicPrintSizePrice[];
  readonly activeSizes: readonly PrintSizeResponse[];
  readonly rollCount: number;
  readonly onUpdateLine: (
    index: number,
    updater: (prev: LiveBookingPrintLineDraft) => LiveBookingPrintLineDraft,
  ) => void;
  readonly onRemoveLine: (index: number) => void;
}) {
  const sizeConfig =
    availableSizes.find((item) => item.printSizeId === line.printSizeId) ?? availableSizes[0];
  const dimensions = sizeConfig
    ? resolveSizeDimensionsText(sizeConfig.printSizeId, activeSizes)
    : null;
  const unitPrice = sizeConfig ? resolvePrintTierUnitPrice(sizeConfig.tiers, line.quantity) : null;
  const estimateVnd = unitPrice !== null ? unitPrice * line.quantity : null;

  return (
    <Card tone="muted" className="p-3">
      <VStack gap="sm">
        <HStack justify="between" align="center" gap="xs">
          <VStack gap="none" className="flex-1 min-w-0">
            <Text variant="secondary">
              Dòng in #{index + 1} · {sizeConfig?.code ?? 'Ảnh in'}
            </Text>
            <Text variant="caption" tone="muted">
              {formatRollScopeLabel(line.rollSequence)}
              {dimensions ? ` · ${dimensions}` : ''}
            </Text>
          </VStack>
          <Button
            testID={`services.booking.print-remove.${index}`}
            label="Xóa"
            size="sm"
            variant="ghost"
            onPress={() => onRemoveLine(index)}
          />
        </HStack>

        <FilterChipGroup
          testIDPrefix={`services.booking.print-size-${index}`}
          label="Khổ ảnh in"
          options={availableSizes.map((item) => ({
            value: String(item.printSizeId),
            label: `${item.code} (${formatVnd(item.tiers[0]?.unitPriceVnd ?? 0)})`,
          }))}
          value={String(sizeConfig?.printSizeId ?? line.printSizeId)}
          onChange={(val) => onUpdateLine(index, (prev) => ({ ...prev, printSizeId: Number(val) }))}
          scrollable
        />

        <HStack justify="between" align="center" gap="xs" className="flex-wrap">
          <VStack gap="none" className="min-w-0 shrink">
            <Text variant="caption" tone="secondary">
              Số lượng ảnh (1–500)
            </Text>
            <Text variant="caption" tone="muted">
              {unitPrice !== null
                ? `${formatVnd(unitPrice)}/tấm → ${formatVnd(estimateVnd ?? 0)}`
                : 'Chưa có đơn giá'}
            </Text>
          </VStack>
          <HStack gap="xs" align="center">
            <Button
              testID={`services.booking.print-dec.${index}`}
              label="-"
              size="sm"
              variant="outline"
              onPress={() =>
                onUpdateLine(index, (prev) => ({
                  ...prev,
                  quantity: clampPrintQuantity(prev.quantity, -5),
                }))
              }
            />
            <Badge label={`${line.quantity} tấm`} tone="brand" />
            <Button
              testID={`services.booking.print-inc.${index}`}
              label="+"
              size="sm"
              variant="outline"
              onPress={() =>
                onUpdateLine(index, (prev) => ({
                  ...prev,
                  quantity: clampPrintQuantity(prev.quantity, 5),
                }))
              }
            />
          </HStack>
        </HStack>

        <FilterChipGroup
          testIDPrefix={`services.booking.print-roll-${index}`}
          label="Áp dụng in từ"
          options={buildRollScopeOptions(rollCount)}
          value={line.rollSequence === null ? 'ALL' : String(line.rollSequence)}
          onChange={(val) =>
            onUpdateLine(index, (prev) => ({
              ...prev,
              rollSequence: val === 'ALL' ? null : Number(val),
            }))
          }
          scrollable
        />
      </VStack>
    </Card>
  );
}

export function BookingPrintLinesSection({
  printPrices,
  rollCount,
  lines,
  onAddLine,
  onUpdateLine,
  onRemoveLine,
}: {
  readonly printPrices: readonly PublicPrintSizePrice[];
  readonly rollCount: number;
  readonly lines: readonly LiveBookingPrintLineDraft[];
  readonly onAddLine: (printSizeId: number) => void;
  readonly onUpdateLine: (
    index: number,
    updater: (prev: LiveBookingPrintLineDraft) => LiveBookingPrintLineDraft,
  ) => void;
  readonly onRemoveLine: (index: number) => void;
}) {
  const sizesQuery = useQuery({
    queryKey: filmLinkQueryKeys.catalogs.printSizes(),
    queryFn: () => filmLinkApi.fetchActivePrintSizes(),
    enabled: printPrices.length > 0,
    staleTime: CATALOG_STALE_TIME_MS,
  });

  if (printPrices.length === 0) {
    return (
      <Card testID="services.booking.print-unavailable" tone="muted">
        <VStack gap="xs">
          <Text variant="secondary">Đặt in ảnh kèm theo</Text>
          <Text variant="caption" tone="muted">
            Phòng Lab hiện chưa cấu hình bảng giá in ảnh, đơn này chỉ tráng và scan.
          </Text>
        </VStack>
      </Card>
    );
  }

  const defaultPrintSizeId = printPrices[0]?.printSizeId ?? 0;

  return (
    <Card testID="services.booking.print-card">
      <VStack gap="sm">
        <HStack justify="between" align="center" gap="xs" className="flex-wrap">
          <VStack gap="none" className="min-w-0 shrink">
            <Text variant="heading">
              Đặt in ảnh kèm theo ({lines.length}/{MAX_PRINT_LINES_PER_ORDER})
            </Text>
            <Text variant="caption" tone="muted">
              Đơn giá tự động theo bậc số lượng của Lab
            </Text>
          </VStack>
          <Button
            testID="services.booking.print-add"
            label="+ Thêm khổ in"
            size="sm"
            variant="secondary"
            disabled={lines.length >= MAX_PRINT_LINES_PER_ORDER || defaultPrintSizeId <= 0}
            onPress={() => onAddLine(defaultPrintSizeId)}
          />
        </HStack>

        {lines.length === 0 ? (
          <Text variant="caption" tone="muted">
            Tùy chọn: chọn thêm khổ ảnh ({printPrices.map((p) => p.code).join(', ')}) nếu bạn muốn
            nhận bản in giấy.
          </Text>
        ) : (
          <VStack gap="xs">
            {lines.map((line, idx) => (
              <PrintLineRowCard
                key={line.id}
                index={idx}
                line={line}
                availableSizes={printPrices}
                activeSizes={sizesQuery.data ?? []}
                rollCount={rollCount}
                onUpdateLine={onUpdateLine}
                onRemoveLine={onRemoveLine}
              />
            ))}
          </VStack>
        )}
      </VStack>
    </Card>
  );
}
