import type { FilmStockResponse, PublicFilmLabResponse, PublicServicePackage } from '@/shared/api';
import { formatVnd } from '@/shared/lib';
import { Button, Card, FilterChipGroup, HStack, Text, VStack } from '@/shared/ui';
import {
  clampExposureCount,
  clampPushPullStops,
  clampShootingIso,
  type LiveBookingRollDraft,
  resolveRollPackage,
  resolveScanOptionId,
} from '../model/services';
import { FilmStockSelectorSection, RollQuantitySummaryBar } from './BookingRollSummaryParts';

const ISO_PRESETS = ['100', '200', '400', '800', '1600', '3200'] as const;

export function BookingRollEditorCard({
  rolls,
  activeIndex,
  selectedLab,
  fallbackPackage,
  stocks,
  onChangeStockSearch,
  onAddRoll,
  onSelectRoll,
  onDuplicateRoll,
  onRemoveRoll,
  onUpdateRoll,
}: {
  readonly rolls: readonly LiveBookingRollDraft[];
  readonly activeIndex: number;
  readonly selectedLab: PublicFilmLabResponse;
  readonly fallbackPackage: PublicServicePackage;
  readonly stocks: readonly FilmStockResponse[];
  readonly onChangeStockSearch: (text: string) => void;
  readonly onAddRoll: () => void;
  readonly onSelectRoll: (index: number) => void;
  readonly onDuplicateRoll: (index: number) => void;
  readonly onRemoveRoll: (index: number) => void;
  readonly onUpdateRoll: (
    index: number,
    updater: (roll: LiveBookingRollDraft) => LiveBookingRollDraft,
  ) => void;
}) {
  const safeIndex = Math.min(Math.max(0, activeIndex), rolls.length - 1);
  const activeRoll = rolls[safeIndex];
  if (!activeRoll) {
    return null;
  }
  const activePackage =
    resolveRollPackage(selectedLab, activeRoll.servicePackageId, fallbackPackage) ??
    fallbackPackage;
  const effectiveScanOptionId = resolveScanOptionId(activePackage, activeRoll.scanOptionId);
  const effectiveStops = activePackage.pushPullAvailable ? activeRoll.pushPullStops : 0;

  return (
    <Card>
      <VStack gap="md">
        <RollQuantitySummaryBar
          rolls={rolls}
          activeIndex={safeIndex}
          selectedLab={selectedLab}
          fallbackPackage={fallbackPackage}
          canAdd={rolls.length < 20}
          onAddRoll={onAddRoll}
          onSelectRoll={onSelectRoll}
          onDuplicateRoll={onDuplicateRoll}
          onRemoveRoll={onRemoveRoll}
        />

        <Text variant="heading">Thông số Cuộn #{safeIndex + 1}</Text>

        {selectedLab.packages.length > 0 ? (
          <FilterChipGroup
            testIDPrefix="services.booking.package"
            label="Gói dịch vụ cho cuộn này"
            options={selectedLab.packages.map((pkg) => ({
              value: String(pkg.id),
              label: `${pkg.packageName} (${formatVnd(pkg.priceVnd)})`,
            }))}
            value={String(activePackage.id)}
            onChange={(val) => {
              const nextPkgId = Number(val);
              const nextPkg = selectedLab.packages.find((p) => p.id === nextPkgId);
              onUpdateRoll(safeIndex, (roll) => ({
                ...roll,
                servicePackageId: nextPkgId,
                scanOptionId: null,
                pushPullStops: nextPkg?.pushPullAvailable ? roll.pushPullStops : 0,
              }));
            }}
            scrollable
          />
        ) : null}

        <FilmStockSelectorSection
          stocks={stocks}
          selectedStockId={activeRoll.filmStockId}
          customStockName={activeRoll.filmStockNameText}
          onChangeCustomStock={(text) => {
            onChangeStockSearch(text);
            onUpdateRoll(safeIndex, (roll) => ({
              ...roll,
              filmStockId: null,
              filmStockNameText: text,
            }));
          }}
          onSelectCatalogStock={(stockId) => {
            onUpdateRoll(safeIndex, (roll) => ({
              ...roll,
              filmStockId: stockId,
              filmStockNameText: '',
            }));
          }}
        />

        {activePackage.scanOptions.length > 0 ? (
          <FilterChipGroup
            testIDPrefix="services.booking.scan"
            label="Tùy chọn độ phân giải Scan"
            options={[
              { value: 'NONE', label: 'Mặc định gói' },
              ...activePackage.scanOptions.map((opt) => ({
                value: String(opt.id),
                label: `${opt.resolutionLabel} (${opt.priceVnd === 0 ? 'Miễn phí' : formatVnd(opt.priceVnd)})`,
              })),
            ]}
            value={effectiveScanOptionId !== null ? String(effectiveScanOptionId) : 'NONE'}
            onChange={(val) =>
              onUpdateRoll(safeIndex, (roll) => ({
                ...roll,
                scanOptionId: val === 'NONE' ? null : Number(val),
              }))
            }
            scrollable
          />
        ) : null}

        <HStack justify="between" align="center" gap="xs" className="flex-wrap py-1">
          <VStack gap="none" className="min-w-0 shrink">
            <Text variant="secondary">Số kiểu chụp / cuộn</Text>
            <Text variant="caption" tone="muted">
              Từ 1 đến 40 kiểu
            </Text>
          </VStack>
          <HStack gap="sm" align="center">
            <Button
              testID="services.booking.exposures-dec"
              label="-"
              size="sm"
              variant="outline"
              className="w-11"
              onPress={() =>
                onUpdateRoll(safeIndex, (roll) => ({
                  ...roll,
                  exposureCount: clampExposureCount(roll.exposureCount, -1),
                }))
              }
            />
            <Text variant="heading" className="w-8 text-center">
              {activeRoll.exposureCount}
            </Text>
            <Button
              testID="services.booking.exposures-inc"
              label="+"
              size="sm"
              variant="outline"
              className="w-11"
              onPress={() =>
                onUpdateRoll(safeIndex, (roll) => ({
                  ...roll,
                  exposureCount: clampExposureCount(roll.exposureCount, 1),
                }))
              }
            />
          </HStack>
        </HStack>

        <FilterChipGroup
          testIDPrefix="services.booking.iso"
          label="Độ nhạy sáng khi chụp (Shooting ISO)"
          options={ISO_PRESETS.map((iso) => ({ value: iso, label: `ISO ${iso}` }))}
          value={String(activeRoll.shootingIso)}
          onChange={(iso) =>
            onUpdateRoll(safeIndex, (roll) => ({
              ...roll,
              shootingIso: clampShootingIso(Number(iso)),
            }))
          }
          scrollable
        />

        <HStack justify="between" align="center" className="py-1">
          <VStack gap="none" className="flex-1 min-w-0 pr-2">
            <Text variant="secondary">Push / Pull (Stops)</Text>
            <Text variant="caption" tone="muted">
              {activePackage.pushPullAvailable
                ? `+${formatVnd(activePackage.pushPullSurchargePerStopVnd ?? 0)} / stop / cuộn`
                : 'Gói này không hỗ trợ Push / Pull'}
            </Text>
          </VStack>
          <HStack gap="sm" align="center">
            <Button
              testID="services.booking.stops-dec"
              label="-"
              size="sm"
              variant="outline"
              className="w-11"
              disabled={!activePackage.pushPullAvailable}
              onPress={() =>
                onUpdateRoll(safeIndex, (roll) => ({
                  ...roll,
                  pushPullStops: clampPushPullStops(roll.pushPullStops, -1),
                }))
              }
            />
            <Text variant="heading" className="w-8 text-center">
              {effectiveStops > 0 ? `+${effectiveStops}` : effectiveStops}
            </Text>
            <Button
              testID="services.booking.stops-inc"
              label="+"
              size="sm"
              variant="outline"
              className="w-11"
              disabled={!activePackage.pushPullAvailable}
              onPress={() =>
                onUpdateRoll(safeIndex, (roll) => ({
                  ...roll,
                  pushPullStops: clampPushPullStops(roll.pushPullStops, 1),
                }))
              }
            />
          </HStack>
        </HStack>
      </VStack>
    </Card>
  );
}
