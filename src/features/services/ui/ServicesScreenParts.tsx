import { memo, useCallback, useMemo, useState } from 'react';
import { View } from 'react-native';
import type {
  PublicFilmLabResponse,
  PublicFilmLabSummaryResponse,
  PublicServicePackage,
} from '@/shared/api';
import { formatDistanceKm, formatVnd } from '@/shared/lib';
import { useTheme } from '@/shared/theme';
import {
  Alert,
  Badge,
  Button,
  Card,
  CardPressArea,
  EmptyState,
  HStack,
  Icon,
  SkeletonListPlaceholder,
  Text,
  VStack,
} from '@/shared/ui';
import type { DirectoryDistanceMode } from '../model/directory-filters';
import { MAX_COMPARE_LABS, MIN_COMPARE_LABS, toggleCompareLab } from '../model/lab-compare';
import { mapServiceApiError } from '../model/services';
import { LabRatingBadge } from './LabRatingBadge';

export function resolveSelectedPackage(
  labDetail: PublicFilmLabResponse | null,
  selectedPackage: PublicServicePackage | null,
): PublicServicePackage | null {
  if (!labDetail) {
    return null;
  }
  if (selectedPackage && labDetail.packages.some((pkg) => pkg.id === selectedPackage.id)) {
    return selectedPackage;
  }
  return labDetail.packages[0] ?? null;
}

export function resolveActiveServiceError(
  activeLabId: number | null,
  errors: readonly unknown[],
  detailError: unknown,
): unknown {
  return errors.find(Boolean) ?? (activeLabId !== null ? detailError : null);
}

export function refetchErroredServiceQueries(
  queries: readonly { readonly isError: boolean; readonly refetch: () => Promise<unknown> }[],
): void {
  for (const query of queries) {
    if (query.isError) {
      void query.refetch();
    }
  }
}

export function resolveServicesRefreshing(
  isLabsRefetching: boolean,
  activeLabId: number | null,
  isDetailRefetching: boolean,
): boolean {
  return isLabsRefetching || (activeLabId !== null && isDetailRefetching);
}

export function resolveMatchingLabDetail(
  labDetail: PublicFilmLabResponse | null,
  activeLabId: number | null,
): PublicFilmLabResponse | null {
  return labDetail?.id === activeLabId ? labDetail : null;
}

export function resolveServicesTopLoading({
  isLabsLoading,
  activeTab,
  activeLabId,
  isDetailLoading,
}: {
  readonly isLabsLoading: boolean;
  readonly activeTab: 'directory' | 'booking';
  readonly activeLabId: number | null;
  readonly isDetailLoading: boolean;
}): boolean {
  return isLabsLoading || (activeTab === 'booking' && activeLabId !== null && isDetailLoading);
}

export function resolveDirectoryInitialTab(paramTab: string | undefined): 'directory' | 'booking' {
  return paramTab === 'booking' ? 'booking' : 'directory';
}

export function findLabSummaryById(
  labs: readonly PublicFilmLabSummaryResponse[],
  labId: number | null,
): PublicFilmLabSummaryResponse | null {
  if (labId === null) {
    return null;
  }
  return labs.find((lab) => lab.id === labId) ?? null;
}

export function restoreDirectoryFilterValues(restored: {
  readonly serviceTypeId: number | 'ALL';
  readonly processId: number | 'ALL';
  readonly formatId: number | 'ALL';
  readonly sort: 'default' | 'price' | 'distance';
  readonly provinceCode?: string | null;
  readonly lat?: number | null;
  readonly lng?: number | null;
  readonly radiusKm?: number | null;
}) {
  return {
    serviceTypeId: restored.serviceTypeId,
    processId: restored.processId,
    formatId: restored.formatId,
    sort: restored.sort,
    provinceCode: restored.provinceCode ?? null,
    lat: restored.lat ?? null,
    lng: restored.lng ?? null,
    radiusKm: restored.radiusKm ?? null,
  };
}

export function ServicesCompareTray({
  comparedLabs,
  compareNotice,
  onOpenCompare,
  onClearCompare,
}: {
  readonly comparedLabs: readonly PublicFilmLabSummaryResponse[];
  readonly compareNotice: string | null;
  readonly onOpenCompare: () => void;
  readonly onClearCompare: () => void;
}) {
  const { palette } = useTheme();
  const canOpen = comparedLabs.length >= MIN_COMPARE_LABS;
  const namesSummary = comparedLabs.map((lab) => lab.labName).join(' · ');

  return (
    <View
      testID="services.compare.tray"
      className="border-t px-4 py-3"
      style={{ borderColor: palette.border, backgroundColor: palette.surface }}
    >
      <VStack gap="xs" className="w-full max-w-lg self-center">
        {compareNotice ? (
          <Alert testID="services.compare.limit-alert" tone="warning" message={compareNotice} />
        ) : null}
        <VStack gap="none">
          <Text variant="caption" tone="muted">
            {canOpen
              ? `Đã chọn ${comparedLabs.length}/${MAX_COMPARE_LABS} Lab để so sánh`
              : `Đã chọn 1/${MAX_COMPARE_LABS} Lab — Chọn thêm ít nhất 1 Lab`}
          </Text>
          <Text variant="secondary" numberOfLines={1}>
            {namesSummary}
          </Text>
        </VStack>
        <HStack gap="xs" align="center">
          <Button
            testID="services.compare.clear"
            label="Xóa"
            size="sm"
            variant="ghost"
            onPress={onClearCompare}
          />
          <Button
            testID="services.compare.open"
            label={`So sánh (${comparedLabs.length}/${MAX_COMPARE_LABS})`}
            size="sm"
            variant="primary"
            className="flex-1"
            disabled={!canOpen}
            onPress={onOpenCompare}
          />
        </HStack>
      </VStack>
    </View>
  );
}

function formatLabCardDistance(
  distanceMode: DirectoryDistanceMode,
  labDistanceKm: number | null | undefined,
  estimatedDistanceKm: number | null | undefined,
): string | null {
  if (distanceMode === 'none') {
    return null;
  }
  if (distanceMode === 'estimated') {
    const formatted = formatDistanceKm(estimatedDistanceKm);
    return formatted ? `~${formatted}` : null;
  }
  return formatDistanceKm(labDistanceKm);
}

export const LabSummaryCard = memo(function LabSummaryCard({
  lab,
  isCompared,
  distanceMode = 'gps',
  estimatedDistanceKm = null,
  onInspectLab,
  onToggleCompare,
}: {
  readonly lab: PublicFilmLabSummaryResponse;
  readonly isCompared: boolean;
  readonly distanceMode?: DirectoryDistanceMode;
  readonly estimatedDistanceKm?: number | null;
  readonly onInspectLab: (labId: number) => void;
  readonly onToggleCompare: (lab: PublicFilmLabSummaryResponse) => void;
}) {
  const distanceLabel = formatLabCardDistance(distanceMode, lab.distanceKm, estimatedDistanceKm);
  return (
    <Card className="flex-1 justify-between p-2.5">
      <CardPressArea
        testID={`services.lab.${lab.id}`}
        accessibilityLabel={`Xem chi tiết ${lab.labName}`}
        onPress={() => onInspectLab(lab.id)}
        className="flex-1 justify-between pb-2.5"
      >
        <VStack gap="xs">
          <HStack gap="xs" align="start" className="min-w-0">
            <Text variant="secondary" className="min-w-0 flex-1 font-semibold" numberOfLines={2}>
              {lab.labName}
            </Text>
            <Icon name="checkmark-circle" size="xs" tone="brand" />
          </HStack>
          <Text variant="caption" tone="muted" numberOfLines={2}>
            {lab.district}, {lab.province}
          </Text>
          <LabRatingBadge
            labId={lab.id}
            testID={`services.lab.${lab.id}.rating`}
            variant="compact"
          />
          {distanceLabel ? (
            <Badge testID={`services.lab.${lab.id}.distance`} label={distanceLabel} tone="info" />
          ) : null}
        </VStack>
        <Text variant="secondary" tone="brand" className="pt-2 font-bold">
          {`Từ ${formatVnd(lab.minPriceVnd)}`}
        </Text>
      </CardPressArea>

      <Button
        testID={`services.compare.toggle.${lab.id}`}
        label={isCompared ? 'Đã chọn' : 'So sánh'}
        size="sm"
        variant={isCompared ? 'primary' : 'outline'}
        onPress={() => onToggleCompare(lab)}
      />
    </Card>
  );
});

export function ServicesStatusBanner({
  error,
  isLoading,
  onRetry,
}: {
  readonly error: unknown;
  readonly isLoading: boolean;
  readonly onRetry: () => void;
}) {
  return (
    <>
      {error ? (
        <VStack gap="sm">
          <Alert testID="services.error" tone="danger" message={mapServiceApiError(error)} />
          <Button
            testID="services.retry"
            label="Thử lại"
            variant="outline"
            size="sm"
            onPress={onRetry}
          />
        </VStack>
      ) : null}

      {isLoading ? (
        <SkeletonListPlaceholder testID="services.loading" variant="grid" count={4} />
      ) : null}
    </>
  );
}

export function ServicesDirectoryEmpty({
  show,
  onReset,
}: {
  readonly show: boolean;
  readonly onReset: () => void;
}) {
  if (!show) {
    return null;
  }
  return (
    <EmptyState
      testID="services.empty"
      actionTestID="services.reset-filters"
      title="Không tìm thấy Phòng Lab phù hợp"
      description="Hãy thử đặt lại bộ lọc dịch vụ, quy trình hóa chất hoặc khổ phim."
      actionLabel="Xóa bộ lọc"
      icon={<Icon name="search" size="lg" tone="muted" />}
      onAction={onReset}
    />
  );
}

export function useLabComparisonTray() {
  const [comparedLabs, setComparedLabs] = useState<readonly PublicFilmLabSummaryResponse[]>([]);
  const [compareNotice, setCompareNotice] = useState<string | null>(null);
  const [compareModalOpen, setCompareModalOpen] = useState(false);

  const handleToggleCompare = useCallback((lab: PublicFilmLabSummaryResponse) => {
    setComparedLabs((prev) => {
      const result = toggleCompareLab(prev, lab);
      setCompareNotice(
        result.limitReached ? 'Chỉ chọn tối đa 3 Phòng Lab để so sánh cùng lúc.' : null,
      );
      return result.labs;
    });
  }, []);

  const handleRemoveCompareLab = useCallback((labId: number) => {
    setComparedLabs((prev) => {
      const nextLabs = prev.filter((item) => item.id !== labId);
      setCompareNotice(null);
      if (nextLabs.length < MIN_COMPARE_LABS) {
        setCompareModalOpen(false);
      }
      return nextLabs;
    });
  }, []);

  const handleClearCompare = useCallback(() => {
    setComparedLabs([]);
    setCompareNotice(null);
    setCompareModalOpen(false);
  }, []);

  const openCompareModal = useCallback(() => {
    setCompareNotice(null);
    setCompareModalOpen(true);
  }, []);

  const closeCompareModal = useCallback(() => {
    setCompareModalOpen(false);
  }, []);

  const comparedLabIds = useMemo(() => new Set(comparedLabs.map((lab) => lab.id)), [comparedLabs]);

  return {
    comparedLabs,
    comparedLabIds,
    compareNotice,
    compareModalOpen,
    handleToggleCompare,
    handleRemoveCompareLab,
    handleClearCompare,
    openCompareModal,
    closeCompareModal,
  };
}
