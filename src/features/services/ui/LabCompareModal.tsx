import { useQueries } from '@tanstack/react-query';
import { type ReactNode, useState } from 'react';
import { Modal, ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import {
  type CatalogItemResponse,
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
  buildLabComparisonResult,
  formatPushPullLabel,
  formatScanOptionsSummary,
  type LabComparisonColumn,
  MIN_COMPARE_LABS,
} from '../model/lab-compare';
import { CatalogFilterBar, findCatalogDisplayLabel } from './CatalogFilterBar';

export type LabCompareModalProps = {
  readonly visible: boolean;
  readonly labs: readonly PublicFilmLabSummaryResponse[];
  readonly initialContext: CompareFilterContext;
  readonly serviceTypes: readonly CatalogItemResponse[];
  readonly processes: readonly CatalogItemResponse[];
  readonly formats: readonly CatalogItemResponse[];
  readonly onRemoveLab: (labId: number) => void;
  readonly onSelectPackage: (lab: PublicFilmLabResponse, pkg: PublicServicePackage) => void;
  readonly onClose: () => void;
};

type RefetchByLabMap = Readonly<Record<number, () => void>>;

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
            Đối chiếu giá gói, thời gian trả & tùy chọn scan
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

function CompareContextFilterBar({
  context,
  filtersExpanded,
  serviceTypes,
  processes,
  formats,
  onToggleExpand,
  onChangeContext,
}: {
  readonly context: CompareFilterContext;
  readonly filtersExpanded: boolean;
  readonly serviceTypes: readonly CatalogItemResponse[];
  readonly processes: readonly CatalogItemResponse[];
  readonly formats: readonly CatalogItemResponse[];
  readonly onToggleExpand: () => void;
  readonly onChangeContext: (next: CompareFilterContext) => void;
}) {
  const { palette } = useTheme();
  const typeLabel = findCatalogDisplayLabel(serviceTypes, context.serviceTypeId, 'Tất cả DV');
  const processLabel = findCatalogDisplayLabel(processes, context.processId, 'Mọi hóa chất');
  const formatLabel = findCatalogDisplayLabel(formats, context.formatId, 'Mọi khổ phim');

  return (
    <View
      className="border-b px-4 py-2.5"
      style={{ borderColor: palette.border, backgroundColor: palette.surfaceMuted }}
    >
      <VStack gap="sm" className="w-full max-w-lg self-center">
        <HStack justify="between" align="center" gap="xs">
          <Text variant="caption" tone="secondary" className="flex-1" numberOfLines={1}>
            {`${processLabel} · ${formatLabel} · ${typeLabel}`}
          </Text>
          <Button
            testID="services.compare.filter-toggle"
            label={filtersExpanded ? 'Thu gọn lọc' : 'Đổi bộ lọc'}
            size="sm"
            variant="ghost"
            onPress={onToggleExpand}
          />
        </HStack>
        {filtersExpanded ? (
          <CatalogFilterBar
            testIDPrefix="services.compare"
            serviceTypes={serviceTypes}
            processes={processes}
            formats={formats}
            selectedServiceTypeId={context.serviceTypeId}
            selectedProcessId={context.processId}
            selectedFormatId={context.formatId}
            onChangeServiceTypeId={(serviceTypeId) =>
              onChangeContext({ ...context, serviceTypeId })
            }
            onChangeProcessId={(processId) => onChangeContext({ ...context, processId })}
            onChangeFormatId={(formatId) => onChangeContext({ ...context, formatId })}
          />
        ) : null}
      </VStack>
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

function buildCompareLabChipMeta(col: LabComparisonColumn): string {
  return typeof col.summary.distanceKm === 'number'
    ? `${col.summary.district} · ${col.summary.distanceKm} km`
    : col.summary.district;
}

function CompareLabHeadersRow({
  columns,
  onRemoveLab,
}: {
  readonly columns: readonly LabComparisonColumn[];
  readonly onRemoveLab: (labId: number) => void;
}) {
  const { palette } = useTheme();
  return (
    <View
      className="border-b px-4 py-2.5"
      style={{ borderColor: palette.border, backgroundColor: palette.surface }}
    >
      <View className="w-full max-w-lg flex-row flex-wrap gap-2 self-center">
        {columns.map((col, idx) => (
          <View
            key={col.labId}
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
                  testID={`services.compare.remove.${col.labId}`}
                  label="Bỏ chọn"
                  size="sm"
                  variant="ghost"
                  onPress={() => onRemoveLab(col.labId)}
                />
              </HStack>
              <Text variant="secondary" numberOfLines={2}>
                {col.summary.labName}
              </Text>
              <Text variant="caption" tone="muted" numberOfLines={1}>
                {buildCompareLabChipMeta(col)}
              </Text>
            </VStack>
          </View>
        ))}
      </View>
    </View>
  );
}

function CompareLabLane({
  col,
  index,
  children,
}: {
  readonly col: LabComparisonColumn;
  readonly index: number;
  readonly children: ReactNode;
}) {
  const { palette } = useTheme();
  const bgColor = index % 2 === 0 ? palette.surface : palette.surfaceMuted;
  const borderColor = index === 0 ? palette.borderStrong : palette.border;
  return (
    <View className="rounded-xl border p-3" style={{ backgroundColor: bgColor, borderColor }}>
      <VStack gap="xs">
        <HStack justify="between" align="center" gap="xs">
          <Badge label={`#${index + 1}`} tone={compareIndexBadgeTone(index)} />
          <Text variant="secondary" className="flex-1" numberOfLines={1}>
            {col.summary.labName}
          </Text>
        </HStack>
        {children}
      </VStack>
    </View>
  );
}

function CompareMetricCard({
  title,
  columns,
  renderCell,
}: {
  readonly title: string;
  readonly columns: readonly LabComparisonColumn[];
  readonly renderCell: (column: LabComparisonColumn) => ReactNode;
}) {
  return (
    <Card tone="default" className="p-3">
      <VStack gap="sm">
        <Text variant="caption" tone="muted">
          {title}
        </Text>
        <VStack gap="sm">
          {columns.map((col, idx) => (
            <CompareLabLane key={col.labId} col={col} index={idx}>
              {renderCell(col)}
            </CompareLabLane>
          ))}
        </VStack>
      </VStack>
    </Card>
  );
}

function ComparePackageCell({
  col,
  onRetry,
}: {
  readonly col: LabComparisonColumn;
  readonly onRetry: () => void;
}) {
  if (col.isLoading) {
    return (
      <Text variant="caption" tone="muted">
        Đang tải gói...
      </Text>
    );
  }
  if (col.errorMessage) {
    return (
      <VStack gap="xs">
        <Alert
          testID={`services.compare.error.${col.labId}`}
          tone="danger"
          message={col.errorMessage}
        />
        <Button
          testID={`services.compare.retry.${col.labId}`}
          label="Thử lại"
          size="sm"
          variant="outline"
          onPress={onRetry}
        />
      </VStack>
    );
  }
  const pkg = col.featuredPackage;
  if (!pkg) {
    return (
      <Text variant="caption" tone="muted">
        Không khớp bộ lọc
      </Text>
    );
  }
  const extraCount = col.matchingPackagesCount - 1;
  return (
    <VStack gap="xs">
      <Text variant="secondary">{pkg.packageName}</Text>
      <Text variant="caption" tone="muted">
        {`${pkg.serviceType.displayName} · ${pkg.filmProcess.displayName} · ${pkg.filmFormat.displayName}`}
      </Text>
      {extraCount > 0 ? (
        <Text variant="caption" tone="secondary">
          +{extraCount} gói khác
        </Text>
      ) : null}
    </VStack>
  );
}

function ComparePriceCell({ col }: { readonly col: LabComparisonColumn }) {
  if (!col.featuredPackage) {
    return (
      <Text variant="caption" tone="muted">
        —
      </Text>
    );
  }
  return (
    <HStack justify="between" align="center" gap="xs">
      <Text variant="secondary" tone="brand">
        {formatVnd(col.featuredPackage.priceVnd)}
      </Text>
      {col.isCheapest ? <Badge label="Rẻ nhất" tone="success" /> : null}
    </HStack>
  );
}

function CompareTurnaroundCell({ col }: { readonly col: LabComparisonColumn }) {
  if (!col.featuredPackage) {
    return (
      <Text variant="caption" tone="muted">
        —
      </Text>
    );
  }
  return (
    <HStack justify="between" align="center" gap="xs">
      <Text variant="secondary">{col.featuredPackage.turnaroundDays} ngày</Text>
      {col.isFastest ? <Badge label="Nhanh nhất" tone="info" /> : null}
    </HStack>
  );
}

function CompareScanAndPushCell({ col }: { readonly col: LabComparisonColumn }) {
  const pkg = col.featuredPackage;
  if (!pkg) {
    return (
      <Text variant="caption" tone="muted">
        —
      </Text>
    );
  }
  const totalRange = col.scanTotalRange;
  const totalText = totalRange
    ? totalRange.minTotalVnd === totalRange.maxTotalVnd
      ? `Tổng: ${formatVnd(totalRange.minTotalVnd)}`
      : `Tổng: ${formatVnd(totalRange.minTotalVnd)}–${formatVnd(totalRange.maxTotalVnd)}`
    : null;

  return (
    <VStack gap="xs">
      <Text variant="caption" tone="secondary">
        {formatScanOptionsSummary(pkg)}
      </Text>
      {totalText ? (
        <Text variant="caption" tone="brand">
          {totalText}
        </Text>
      ) : null}
      <Text variant="caption" tone="muted">
        Push/Pull: {formatPushPullLabel(pkg)}
      </Text>
    </VStack>
  );
}

function CompareLocationCell({ col }: { readonly col: LabComparisonColumn }) {
  const weekendText =
    col.openWeekend === null ? null : col.openWeekend ? 'Mở cuối tuần' : 'Nghỉ T7–CN';

  return (
    <VStack gap="xs" align="start">
      <Text variant="caption" tone="secondary">
        {col.summary.province}
      </Text>
      <Text variant="caption" tone="muted">
        Giá Lab từ {formatVnd(col.summary.minPriceVnd)}
      </Text>
      {weekendText ? (
        <Badge label={weekendText} tone={col.openWeekend ? 'success' : 'neutral'} />
      ) : null}
      {col.openingSummary ? (
        <Text variant="caption" tone="muted">
          {col.openingSummary}
        </Text>
      ) : null}
    </VStack>
  );
}

function CompareMetricsScrollBody({
  columns,
  specsAligned,
  refetchByLab,
}: {
  readonly columns: readonly LabComparisonColumn[];
  readonly specsAligned: boolean;
  readonly refetchByLab: RefetchByLabMap;
}) {
  return (
    <ScrollView className="flex-1" contentContainerClassName="px-4 py-3">
      <VStack gap="sm" className="w-full max-w-lg self-center">
        {!specsAligned ? (
          <Alert
            testID="services.compare.mismatch-alert"
            tone="warning"
            message="Các Lab đang hiển thị khác loại dịch vụ/khổ phim. Hãy chọn bộ lọc cụ thể để so sánh Rẻ nhất & Nhanh nhất."
          />
        ) : null}

        <CompareMetricCard
          title="Gói dịch vụ đối chiếu"
          columns={columns}
          renderCell={(col) => (
            <ComparePackageCell col={col} onRetry={() => refetchByLab[col.labId]?.()} />
          )}
        />

        <CompareMetricCard
          title="Giá tráng cơ bản"
          columns={columns}
          renderCell={(col) => <ComparePriceCell col={col} />}
        />

        <CompareMetricCard
          title="Thời gian trả dự kiến"
          columns={columns}
          renderCell={(col) => <CompareTurnaroundCell col={col} />}
        />

        <CompareMetricCard
          title="Tùy chọn Scan & Push/Pull"
          columns={columns}
          renderCell={(col) => <CompareScanAndPushCell col={col} />}
        />

        <CompareMetricCard
          title="Khu vực & Giờ mở cửa"
          columns={columns}
          renderCell={(col) => <CompareLocationCell col={col} />}
        />
      </VStack>
    </ScrollView>
  );
}

function CompareBookingFooter({
  columns,
  onSelectPackage,
}: {
  readonly columns: readonly LabComparisonColumn[];
  readonly onSelectPackage: (lab: PublicFilmLabResponse, pkg: PublicServicePackage) => void;
}) {
  const { palette } = useTheme();
  return (
    <View
      className="border-t px-4 py-3"
      style={{ borderColor: palette.border, backgroundColor: palette.surface }}
    >
      <View className="w-full max-w-lg flex-row flex-wrap gap-2 self-center">
        {columns.map((col) => {
          const detail = col.detail;
          const pkg = col.featuredPackage;
          return (
            <Button
              key={col.labId}
              testID={`services.compare.book.${col.labId}`}
              label={buildCompareFooterLabel(col.summary.labName)}
              size="sm"
              variant="primary"
              icon={<Icon name="calendar-outline" size="xs" tone="inverse" />}
              className="min-w-36 flex-1"
              disabled={!detail || !pkg || col.isLoading}
              onPress={() => {
                if (detail && pkg) {
                  onSelectPackage(detail, pkg);
                }
              }}
            />
          );
        })}
      </View>
    </View>
  );
}

function LabCompareModalContent({
  labs,
  initialContext,
  serviceTypes,
  processes,
  formats,
  onRemoveLab,
  onSelectPackage,
  onClose,
}: Omit<LabCompareModalProps, 'visible'>) {
  const { palette } = useTheme();
  const insets = useSafeAreaInsets();
  const [context, setContext] = useState<CompareFilterContext>(initialContext);
  const [filtersExpanded, setFiltersExpanded] = useState(false);
  const isDeferredReady = useDeferredMount(true);

  const detailQueries = useQueries({
    queries: labs.map((lab) => ({
      queryKey: filmLinkQueryKeys.labs.detail(lab.id),
      queryFn: () => filmLinkApi.fetchPublicFilmLabDetail(lab.id),
      staleTime: SIGNED_URL_STALE_TIME_MS,
    })),
  });

  const refetchByLab: Record<number, () => void> = {};
  const inputs = labs.map((summary, idx) => {
    const query = detailQueries[idx];
    refetchByLab[summary.id] = () => {
      void query?.refetch();
    };
    return {
      summary,
      detail: query?.data ?? null,
      isLoading: query?.isLoading ?? true,
      error: query?.error ?? null,
    };
  });

  const { columns, specsAligned } = buildLabComparisonResult(inputs, context);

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
      <CompareModalHeader labCount={columns.length} onClose={onClose} />
      <CompareContextFilterBar
        context={context}
        filtersExpanded={filtersExpanded}
        serviceTypes={serviceTypes}
        processes={processes}
        formats={formats}
        onToggleExpand={() => setFiltersExpanded((prev) => !prev)}
        onChangeContext={setContext}
      />
      {isDeferredReady ? (
        <>
          <CompareLabHeadersRow columns={columns} onRemoveLab={onRemoveLab} />
          <CompareMetricsScrollBody
            columns={columns}
            specsAligned={specsAligned}
            refetchByLab={refetchByLab}
          />
          <CompareBookingFooter columns={columns} onSelectPackage={onSelectPackage} />
        </>
      ) : (
        <View className="flex-1 px-4 py-4">
          <Card tone="muted">
            <Text variant="caption" tone="muted">
              Đang chuẩn bị bảng so sánh Phòng Lab...
            </Text>
          </Card>
        </View>
      )}
    </View>
  );
}

export function LabCompareModal({
  visible,
  labs,
  initialContext,
  serviceTypes,
  processes,
  formats,
  onRemoveLab,
  onSelectPackage,
  onClose,
}: LabCompareModalProps) {
  const isReady = visible && labs.length >= MIN_COMPARE_LABS;
  const sessionKey = `${initialContext.serviceTypeId}-${initialContext.processId}-${initialContext.formatId}`;

  return (
    <Modal visible={isReady} animationType="slide" onRequestClose={onClose}>
      {isReady ? (
        <LabCompareModalContent
          key={sessionKey}
          labs={labs}
          initialContext={initialContext}
          serviceTypes={serviceTypes}
          processes={processes}
          formats={formats}
          onRemoveLab={onRemoveLab}
          onSelectPackage={onSelectPackage}
          onClose={onClose}
        />
      ) : null}
    </Modal>
  );
}
