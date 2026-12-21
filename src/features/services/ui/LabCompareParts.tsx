import type { ReactNode } from 'react';
import { ScrollView, View } from 'react-native';
import type {
  FilmLabComparisonItemResponse,
  PublicFilmLabResponse,
  PublicServicePackage,
} from '@/shared/api';
import { formatVnd } from '@/shared/lib';
import { useTheme } from '@/shared/theme';
import { Badge, Button, Card, HStack, IconButton, Text, VStack } from '@/shared/ui';
import type { CompareFilterContext } from '../model/directory-filters';
import {
  formatCompareExpressLabel,
  formatCompareOffersSummary,
  formatCompareOnTimeRate,
  formatCompareRating,
  formatStandardTurnaroundRange,
} from '../model/lab-compare';

export function CompareModalHeader({
  labCount,
  onClose,
}: {
  readonly labCount: number;
  readonly onClose: () => void;
}) {
  const { palette } = useTheme();
  return (
    <View
      className="border-b px-4 py-3"
      style={{ borderColor: palette.border, backgroundColor: palette.surface }}
    >
      <HStack justify="between" align="center">
        <VStack gap="none" className="flex-1">
          <Text variant="heading">So sánh Phòng Lab ({labCount})</Text>
          <Text variant="caption" tone="muted">
            Đánh giá, tỉ lệ đúng hạn, Express & bảng giá theo từng cặp khổ/quy trình
          </Text>
        </VStack>
        <IconButton
          testID="services.compare.close"
          icon="close-outline"
          accessibilityLabel="Đóng bảng so sánh Phòng Lab"
          onPress={onClose}
        />
      </HStack>
    </View>
  );
}

function compareIndexBadgeTone(index: number): 'brand' | 'info' | 'neutral' {
  if (index === 0) {
    return 'brand';
  }
  if (index === 1) {
    return 'info';
  }
  return 'neutral';
}

export function CompareLabHeadersRow({
  items,
  onRemoveLab,
}: {
  readonly items: readonly FilmLabComparisonItemResponse[];
  readonly onRemoveLab: (labId: number) => void;
}) {
  const { palette } = useTheme();
  return (
    <View
      className="border-b px-4 py-2.5"
      style={{ borderColor: palette.border, backgroundColor: palette.surface }}
    >
      <View className="w-full max-w-lg flex-row flex-wrap gap-2 self-center">
        {items.map((item, idx) => (
          <View
            key={item.id}
            className="min-w-36 flex-1 rounded-xl border px-2.5 py-2"
            style={{
              backgroundColor: idx === 0 ? palette.brandSoft : palette.surfaceMuted,
              borderColor: idx === 0 ? palette.brand : palette.borderStrong,
            }}
          >
            <VStack gap="xs">
              <HStack justify="between" align="center" gap="xs">
                <Badge label={`#${idx + 1}`} tone={compareIndexBadgeTone(idx)} />
                <Button
                  testID={`services.compare.remove.${item.id}`}
                  label="Bỏ chọn"
                  size="sm"
                  variant="ghost"
                  onPress={() => onRemoveLab(item.id)}
                />
              </HStack>
              <Text variant="secondary" numberOfLines={2}>
                {item.labName}
              </Text>
              <Text variant="caption" tone="muted" numberOfLines={1}>
                {typeof item.distanceKm === 'number'
                  ? `${item.district} · ${item.distanceKm} km`
                  : item.district}
              </Text>
            </VStack>
          </View>
        ))}
      </View>
    </View>
  );
}

function CompareMetricCard({
  title,
  items,
  renderCell,
}: {
  readonly title: string;
  readonly items: readonly FilmLabComparisonItemResponse[];
  readonly renderCell: (item: FilmLabComparisonItemResponse) => ReactNode;
}) {
  const { palette } = useTheme();
  return (
    <Card tone="default" className="p-3">
      <VStack gap="sm">
        <Text variant="caption" tone="muted">
          {title}
        </Text>
        <VStack gap="sm">
          {items.map((item, idx) => (
            <View
              key={item.id}
              className="rounded-xl border p-3"
              style={{
                backgroundColor: idx % 2 === 0 ? palette.surface : palette.surfaceMuted,
                borderColor: idx === 0 ? palette.borderStrong : palette.border,
              }}
            >
              <VStack gap="xs">
                <HStack justify="between" align="center" gap="xs">
                  <Badge label={`#${idx + 1}`} tone={compareIndexBadgeTone(idx)} />
                  <Text variant="secondary" className="flex-1" numberOfLines={1}>
                    {item.labName}
                  </Text>
                </HStack>
                {renderCell(item)}
              </VStack>
            </View>
          ))}
        </VStack>
      </VStack>
    </Card>
  );
}

export function pickInitialPackageForContext(
  detail: PublicFilmLabResponse,
  context: CompareFilterContext,
): PublicServicePackage | null {
  const matched = detail.packages.find((pkg) => {
    const matchesType =
      context.serviceTypeId === 'ALL' || pkg.serviceType.id === context.serviceTypeId;
    const matchesProcess = context.processId === 'ALL' || pkg.filmProcess.id === context.processId;
    const matchesFormat = context.formatId === 'ALL' || pkg.filmFormat.id === context.formatId;
    return matchesType && matchesProcess && matchesFormat;
  });
  return matched ?? detail.packages[0] ?? null;
}

export function CompareMetricsScrollBody({
  items,
}: {
  readonly items: readonly FilmLabComparisonItemResponse[];
}) {
  return (
    <ScrollView className="flex-1" contentContainerClassName="px-4 py-3">
      <VStack gap="sm" className="w-full max-w-lg self-center">
        <CompareMetricCard
          title="Đánh giá & Tỉ lệ đúng hạn (90 ngày)"
          items={items}
          renderCell={(item) => (
            <HStack gap="xs" className="flex-wrap">
              <Badge
                label={`Đánh giá: ${formatCompareRating(item.averageRating, item.reviewCount)}`}
                tone="info"
              />
              <Badge
                label={`Đúng hạn: ${formatCompareOnTimeRate(item.onTimeRate)}`}
                tone={item.onTimeRate !== null && item.onTimeRate >= 0.85 ? 'success' : 'neutral'}
              />
            </HStack>
          )}
        />

        <CompareMetricCard
          title="Thời gian trả & Gói Express"
          items={items}
          renderCell={(item) => (
            <VStack gap="xs">
              <Text variant="secondary">
                Tiêu chuẩn:{' '}
                {formatStandardTurnaroundRange(
                  item.standardTurnaroundDaysMin,
                  item.standardTurnaroundDaysMax,
                )}
              </Text>
              <Text variant="caption" tone={item.expressAvailable ? 'brand' : 'muted'}>
                {formatCompareExpressLabel(item)}
              </Text>
            </VStack>
          )}
        />

        <CompareMetricCard
          title="Bảng giá thấp nhất theo cặp (Khổ · Quy trình)"
          items={items}
          renderCell={(item) => (
            <VStack gap="xs">
              <Text variant="caption" tone="secondary">
                {formatCompareOffersSummary(item.offers)}
              </Text>
              <Badge
                label={item.printAvailable ? 'Có nhận in ảnh' : 'Không nhận in ảnh'}
                tone={item.printAvailable ? 'success' : 'neutral'}
              />
            </VStack>
          )}
        />

        <CompareMetricCard
          title="Hỗ trợ khổ phim & quy trình"
          items={items}
          renderCell={(item) => (
            <VStack gap="xs">
              <Text variant="caption" tone="secondary">
                Khổ: {item.filmFormats.map((f) => f.displayName).join(', ') || '—'}
              </Text>
              <Text variant="caption" tone="secondary">
                Quy trình: {item.filmProcesses.map((p) => p.displayName).join(', ') || '—'}
              </Text>
              <Text variant="caption" tone="muted">
                {`${item.addressLine}, ${item.district}, ${item.province}`}
              </Text>
            </VStack>
          )}
        />

        <CompareMetricCard
          title="Giá khởi điểm công khai"
          items={items}
          renderCell={(item) => {
            const minPrice =
              item.offers.length > 0
                ? Math.min(...item.offers.map((offer) => offer.minPriceVnd))
                : null;
            return (
              <Text variant="secondary" tone="brand">
                {minPrice !== null ? `Từ ${formatVnd(minPrice)}` : '—'}
              </Text>
            );
          }}
        />
      </VStack>
    </ScrollView>
  );
}
