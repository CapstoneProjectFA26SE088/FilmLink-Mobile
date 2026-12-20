import { useQuery, useQueryClient } from '@tanstack/react-query';
import { type ReactNode, useState } from 'react';
import { Modal, ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import {
  type CatalogItemResponse,
  type FilmLabComparisonItemResponse,
  filmLinkApi,
  filmLinkQueryKeys,
  type PublicFilmLabResponse,
  type PublicFilmLabSummaryResponse,
  type PublicServicePackage,
  SIGNED_URL_STALE_TIME_MS,
} from '@/shared/api';
import { useDeferredMount } from '@/shared/hooks';
import { formatVnd } from '@/shared/lib';
import { useTheme } from '@/shared/theme';
import { Alert, Badge, Button, Card, HStack, Icon, IconButton, Text, VStack } from '@/shared/ui';
import type { CompareFilterContext } from '../model/directory-filters';
import {
  buildCompareFooterLabel,
  formatCompareExpressLabel,
  formatCompareOffersSummary,
  formatCompareOnTimeRate,
  formatCompareRating,
  formatStandardTurnaroundRange,
  MIN_COMPARE_LABS,
} from '../model/lab-compare';
import { mapServiceApiError } from '../model/services';

export type LabCompareModalProps = {
  readonly visible: boolean;
  readonly labs: readonly PublicFilmLabSummaryResponse[];
  readonly initialContext: CompareFilterContext;
  readonly serviceTypes: readonly CatalogItemResponse[];
  readonly processes: readonly CatalogItemResponse[];
  readonly formats: readonly CatalogItemResponse[];
  readonly coords?: { readonly lat: number; readonly lng: number } | null;
  readonly onRemoveLab: (labId: number) => void;
  readonly onSelectPackage: (lab: PublicFilmLabResponse, pkg: PublicServicePackage) => void;
  readonly onClose: () => void;
};

function CompareModalHeader({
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

function CompareLabHeadersRow({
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

function pickInitialPackageForContext(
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

function CompareMetricsScrollBody({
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

function LabCompareModalContent({
  labs,
  initialContext,
  coords,
  onRemoveLab,
  onSelectPackage,
  onClose,
}: Omit<LabCompareModalProps, 'visible' | 'serviceTypes' | 'processes' | 'formats'>) {
  const { palette } = useTheme();
  const insets = useSafeAreaInsets();
  const queryClient = useQueryClient();
  const isDeferredReady = useDeferredMount(true);
  const [bookingLabId, setBookingLabId] = useState<number | null>(null);
  const [handoffError, setHandoffError] = useState<string | null>(null);

  const ids = labs.map((lab) => lab.id);
  const compareQuery = useQuery({
    queryKey: filmLinkQueryKeys.labs.compare(ids, coords ?? undefined),
    queryFn: () =>
      filmLinkApi.comparePublicFilmLabs({
        ids,
        ...(coords ? { lat: coords.lat, lng: coords.lng } : {}),
      }),
    staleTime: SIGNED_URL_STALE_TIME_MS,
  });

  const handleBookLab = async (labId: number) => {
    setBookingLabId(labId);
    setHandoffError(null);
    try {
      const detail = await queryClient.fetchQuery({
        queryKey: filmLinkQueryKeys.labs.detail(labId),
        queryFn: () => filmLinkApi.fetchPublicFilmLabDetail(labId),
        staleTime: SIGNED_URL_STALE_TIME_MS,
      });
      const pkg = pickInitialPackageForContext(detail, initialContext);
      if (!pkg) {
        setHandoffError('Phòng Lab này hiện chưa có gói dịch vụ đang mở bán.');
        return;
      }
      onSelectPackage(detail, pkg);
    } catch (error) {
      setHandoffError(mapServiceApiError(error));
    } finally {
      setBookingLabId(null);
    }
  };

  const items = compareQuery.data?.labs ?? [];

  return (
    <View
      testID="services.compare.modal"
      className="flex-1"
      style={{
        backgroundColor: palette.background,
        paddingTop: insets.top,
        paddingBottom: insets.bottom,
      }}
    >
      <CompareModalHeader labCount={items.length || labs.length} onClose={onClose} />

      {handoffError ? (
        <View className="px-4 pt-3">
          <Alert testID="services.compare.error" tone="danger" message={handoffError} />
        </View>
      ) : null}

      {compareQuery.isLoading || !isDeferredReady ? (
        <View className="flex-1 px-4 py-4">
          <Card testID="services.compare.loading" tone="muted">
            <Text variant="caption" tone="muted">
              Đang tải dữ liệu so sánh Phòng Lab...
            </Text>
          </Card>
        </View>
      ) : compareQuery.isError ? (
        <View className="flex-1 px-4 py-4">
          <VStack gap="sm">
            <Alert
              testID="services.compare.error"
              tone="danger"
              message={mapServiceApiError(compareQuery.error)}
            />
            <Button
              testID="services.compare.retry"
              label="Thử lại"
              size="sm"
              variant="outline"
              onPress={() => void compareQuery.refetch()}
            />
          </VStack>
        </View>
      ) : (
        <>
          <CompareLabHeadersRow items={items} onRemoveLab={onRemoveLab} />
          <CompareMetricsScrollBody items={items} />
          <View
            className="border-t px-4 py-3"
            style={{ borderColor: palette.border, backgroundColor: palette.surface }}
          >
            <View className="w-full max-w-lg flex-row flex-wrap gap-2 self-center">
              {items.map((item) => (
                <Button
                  key={item.id}
                  testID={`services.compare.book.${item.id}`}
                  label={buildCompareFooterLabel(item.labName)}
                  size="sm"
                  variant="primary"
                  icon={<Icon name="calendar-outline" size="xs" tone="inverse" />}
                  className="min-w-36 flex-1"
                  loading={bookingLabId === item.id}
                  disabled={bookingLabId !== null}
                  onPress={() => void handleBookLab(item.id)}
                />
              ))}
            </View>
          </View>
        </>
      )}
    </View>
  );
}

export function LabCompareModal({
  visible,
  labs,
  initialContext,
  coords = null,
  onRemoveLab,
  onSelectPackage,
  onClose,
}: LabCompareModalProps) {
  const isReady = visible && labs.length >= MIN_COMPARE_LABS;
  const sessionKey = `${labs.map((lab) => lab.id).join(',')}-${coords?.lat ?? ''}-${coords?.lng ?? ''}`;

  return (
    <Modal visible={isReady} animationType="slide" onRequestClose={onClose}>
      {isReady ? (
        <LabCompareModalContent
          key={sessionKey}
          labs={labs}
          initialContext={initialContext}
          coords={coords}
          onRemoveLab={onRemoveLab}
          onSelectPackage={onSelectPackage}
          onClose={onClose}
        />
      ) : null}
    </Modal>
  );
}
