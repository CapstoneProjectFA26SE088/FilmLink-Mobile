import type { FilmStockResponse, PublicFilmLabResponse, PublicServicePackage } from '@/shared/api';
import {
  Badge,
  Button,
  Card,
  FilmCanisterChip,
  FilterChipGroup,
  HStack,
  Icon,
  Input,
  Text,
  VStack,
} from '@/shared/ui';
import { type LiveBookingRollDraft, resolveRollPackage } from '../model/services';

export function FilmStockSelectorSection({
  stocks,
  selectedStockId,
  customStockName,
  onChangeCustomStock,
  onSelectCatalogStock,
}: {
  readonly stocks: readonly FilmStockResponse[];
  readonly selectedStockId: number | null;
  readonly customStockName: string;
  readonly onChangeCustomStock: (text: string) => void;
  readonly onSelectCatalogStock: (stockId: number) => void;
}) {
  return (
    <VStack gap="sm">
      <Input
        testID="services.booking.film-stock"
        label="Dòng phim (chọn danh mục hoặc nhập tự do)"
        value={customStockName}
        onChangeText={onChangeCustomStock}
        placeholder="Kodak Portra 400"
        icon={<Icon name="camera-outline" size="sm" tone="muted" />}
      />
      {selectedStockId !== null
        ? (() => {
            const matchedStock = stocks.find((s) => s.id === selectedStockId);
            return matchedStock ? (
              <FilmCanisterChip
                testID={`services.booking.stock-chip.${matchedStock.id}`}
                label={`${matchedStock.stockName} · ${matchedStock.iso}`}
                manufacturer={matchedStock.manufacturer}
                processCode={matchedStock.defaultFilmProcessName}
              />
            ) : (
              <Badge label={`Đã chọn dòng phim danh mục #${selectedStockId}`} tone="brand" />
            );
          })()
        : null}
      {stocks.length > 0 ? (
        <FilterChipGroup
          testIDPrefix="services.booking.stock"
          label="Danh mục phim phổ biến"
          options={stocks.map((stock) => ({
            value: String(stock.id),
            label: `${stock.stockName} (${stock.iso})`,
          }))}
          value={selectedStockId !== null ? String(selectedStockId) : ''}
          onChange={(val) => onSelectCatalogStock(Number(val))}
          scrollable
        />
      ) : null}
    </VStack>
  );
}

function RollSummaryCard({
  roll,
  idx,
  isActive,
  pkg,
  canAdd,
  canRemove,
  onSelectRoll,
  onDuplicateRoll,
  onRemoveRoll,
}: {
  readonly roll: LiveBookingRollDraft;
  readonly idx: number;
  readonly isActive: boolean;
  readonly pkg: PublicServicePackage | null | undefined;
  readonly canAdd: boolean;
  readonly canRemove: boolean;
  readonly onSelectRoll: (index: number) => void;
  readonly onDuplicateRoll: (index: number) => void;
  readonly onRemoveRoll: (index: number) => void;
}) {
  const stockText =
    roll.filmStockId !== null
      ? `Danh mục #${roll.filmStockId}`
      : roll.filmStockNameText.trim() || 'Chưa chọn phim';
  return (
    <Card tone={isActive ? 'brand' : 'muted'} className="p-3">
      <VStack gap="xs">
        <HStack justify="between" align="center" gap="xs">
          <VStack gap="none" className="flex-1 min-w-0">
            <Text variant="secondary">
              Cuộn #{idx + 1} · {stockText}
            </Text>
            <Text variant="caption" tone="muted">
              {pkg?.packageName ?? 'Chưa chọn gói'} · {roll.exposureCount} kiểu · ISO{' '}
              {roll.shootingIso}
            </Text>
            {pkg ? (
              <FilmCanisterChip
                label={pkg.filmProcess.displayName}
                processCode={pkg.filmProcess.code}
                manufacturer={roll.filmStockNameText}
              />
            ) : null}
          </VStack>
          <Badge
            label={isActive ? 'Đang sửa' : `#${idx + 1}`}
            tone={isActive ? 'brand' : 'neutral'}
          />
        </HStack>
        <HStack gap="xs">
          {!isActive ? (
            <Button
              testID={`services.booking.roll-select.${idx}`}
              label="Chỉnh sửa"
              size="sm"
              variant="outline"
              onPress={() => onSelectRoll(idx)}
            />
          ) : null}
          <Button
            testID={`services.booking.roll-duplicate.${idx}`}
            label="Nhân bản"
            size="sm"
            variant="ghost"
            disabled={!canAdd}
            onPress={() => onDuplicateRoll(idx)}
          />
          {canRemove ? (
            <Button
              testID={`services.booking.roll-remove.${idx}`}
              label="Xóa"
              size="sm"
              variant="ghost"
              onPress={() => onRemoveRoll(idx)}
            />
          ) : null}
        </HStack>
      </VStack>
    </Card>
  );
}

export function RollQuantitySummaryBar({
  rolls,
  activeIndex,
  selectedLab,
  fallbackPackage,
  canAdd,
  onAddRoll,
  onSelectRoll,
  onDuplicateRoll,
  onRemoveRoll,
}: {
  readonly rolls: readonly LiveBookingRollDraft[];
  readonly activeIndex: number;
  readonly selectedLab: PublicFilmLabResponse;
  readonly fallbackPackage: PublicServicePackage;
  readonly canAdd: boolean;
  readonly onAddRoll: () => void;
  readonly onSelectRoll: (index: number) => void;
  readonly onDuplicateRoll: (index: number) => void;
  readonly onRemoveRoll: (index: number) => void;
}) {
  return (
    <VStack gap="sm">
      <HStack justify="between" align="center" gap="xs" className="flex-wrap">
        <VStack gap="none" className="min-w-0 shrink">
          <Text variant="heading">Danh sách cuộn phim ({rolls.length}/20)</Text>
          <Text variant="caption" tone="muted">
            Mỗi cuộn có thể chọn gói dịch vụ & thông số riêng
          </Text>
        </VStack>
        <Button
          testID="services.booking.roll-add"
          label="+ Thêm cuộn"
          size="sm"
          variant="secondary"
          disabled={!canAdd}
          onPress={onAddRoll}
        />
      </HStack>

      {rolls.map((roll, idx) => (
        <RollSummaryCard
          key={roll.id}
          roll={roll}
          idx={idx}
          isActive={idx === activeIndex}
          pkg={resolveRollPackage(selectedLab, roll.servicePackageId, fallbackPackage)}
          canAdd={canAdd}
          canRemove={rolls.length > 1}
          onSelectRoll={onSelectRoll}
          onDuplicateRoll={onDuplicateRoll}
          onRemoveRoll={onRemoveRoll}
        />
      ))}
    </VStack>
  );
}
