import { useQuery } from '@tanstack/react-query';
import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Keyboard, View } from 'react-native';
import {
  CATALOG_STALE_TIME_MS,
  type CatalogItemResponse,
  filmLinkApi,
  filmLinkQueryKeys,
  type PublicFilmLabResponse,
  type PublicFilmLabSummaryResponse,
  type PublicServicePackage,
  SIGNED_URL_STALE_TIME_MS,
} from '@/shared/api';
import { authStore, type LabSelectionDraft, LabSelectionDraftSchema } from '@/shared/domain';
import { useDraftPersistence, useRefreshOnFocus } from '@/shared/hooks';
import { firstRouteParam, formatVnd, type RawRouteParam, useStore } from '@/shared/lib';
import { useTheme } from '@/shared/theme';
import {
  Alert,
  Badge,
  Button,
  Card,
  DraftRecoveryBanner,
  EmptyState,
  HStack,
  Icon,
  MediaImage,
  Screen,
  SegmentedControl,
  Text,
  VStack,
} from '@/shared/ui';
import {
  areDirectoryFiltersEqual,
  buildPublicLabSearchParams,
  DEFAULT_DIRECTORY_FILTERS,
  type DirectoryFilterValues,
  filterPublicLabSummaries,
} from '../model/directory-filters';
import { MAX_COMPARE_LABS, MIN_COMPARE_LABS, toggleCompareLab } from '../model/lab-compare';
import { formatOpeningHoursSummary, mapServiceApiError } from '../model/services';
import { BookingWizardSection } from './BookingWizardSection';
import { DirectoryFilterPanel } from './DirectoryFilterPanel';
import { LabCompareModal } from './LabCompareModal';

function parsePositiveId(raw: string | undefined): number | null {
  if (!raw) {
    return null;
  }
  const parsed = Number(raw);
  return Number.isInteger(parsed) && parsed > 0 ? parsed : null;
}

function ServicesCompareTray({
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

function resolveSelectedPackage(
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

function LabPackageRow({
  pkg,
  isSelected,
  onSelect,
}: {
  readonly pkg: PublicServicePackage;
  readonly isSelected: boolean;
  readonly onSelect: (pkg: PublicServicePackage) => void;
}) {
  return (
    <Card tone={isSelected ? 'brand' : 'muted'} className="p-3">
      <HStack justify="between" align="center" gap="sm">
        <VStack gap="none" className="flex-1 min-w-0">
          <Text variant="secondary">{pkg.packageName}</Text>
          <Text variant="caption" tone="muted">
            {pkg.filmProcess.displayName} · {pkg.filmFormat.displayName} · {pkg.turnaroundDays} ngày
          </Text>
        </VStack>
        <Button
          testID={`services.pkg.${pkg.id}`}
          label={formatVnd(pkg.priceVnd)}
          size="sm"
          variant={isSelected ? 'primary' : 'outline'}
          onPress={() => onSelect(pkg)}
        />
      </HStack>
    </Card>
  );
}

function LabDetailSection({
  labDetail,
  selectedPackageId,
  onSelectPackage,
}: {
  readonly labDetail: PublicFilmLabResponse;
  readonly selectedPackageId: number | null;
  readonly onSelectPackage: (lab: PublicFilmLabResponse, pkg: PublicServicePackage) => void;
}) {
  const coverImage = labDetail.images[0];

  return (
    <VStack gap="sm" className="pt-2">
      {coverImage ? (
        <MediaImage uri={coverImage.url} accessibilityLabel={`Ảnh ${labDetail.labName}`} />
      ) : null}
      {labDetail.description ? (
        <Text variant="body" tone="secondary">
          {labDetail.description}
        </Text>
      ) : null}
      <Text variant="caption" tone="muted">
        {formatOpeningHoursSummary(labDetail.openingHours)}
      </Text>
      {labDetail.packages.length === 0 ? (
        <Text variant="caption" tone="muted">
          Phòng Lab chưa công khai gói dịch vụ trực tuyến.
        </Text>
      ) : (
        <VStack gap="xs">
          {labDetail.packages.map((pkg) => (
            <LabPackageRow
              key={pkg.id}
              pkg={pkg}
              isSelected={pkg.id === selectedPackageId}
              onSelect={(chosenPkg) => onSelectPackage(labDetail, chosenPkg)}
            />
          ))}
        </VStack>
      )}
    </VStack>
  );
}

function LabSummaryCard({
  lab,
  isActive,
  isCompared,
  labDetail,
  isLoadingDetail,
  selectedPackageId,
  onInspectLab,
  onToggleCompare,
  onSelectPackage,
}: {
  readonly lab: PublicFilmLabSummaryResponse;
  readonly isActive: boolean;
  readonly isCompared: boolean;
  readonly labDetail: PublicFilmLabResponse | null;
  readonly isLoadingDetail: boolean;
  readonly selectedPackageId: number | null;
  readonly onInspectLab: (labId: number) => void;
  readonly onToggleCompare: (lab: PublicFilmLabSummaryResponse) => void;
  readonly onSelectPackage: (lab: PublicFilmLabResponse, pkg: PublicServicePackage) => void;
}) {
  return (
    <Card>
      <VStack gap="sm">
        <HStack justify="between" align="start" gap="xs">
          <VStack gap="none" className="flex-1 min-w-0 pr-2">
            <HStack gap="xs" align="center" className="min-w-0">
              <Text variant="heading" className="min-w-0 shrink">
                {lab.labName}
              </Text>
              <Icon name="checkmark-circle" size="xs" tone="brand" />
            </HStack>
            <Text variant="caption" tone="muted">
              {lab.addressLine}, {lab.district}, {lab.province}
            </Text>
          </VStack>
          <Badge label={`Từ ${formatVnd(lab.minPriceVnd)}`} tone="brand" />
        </HStack>

        <HStack gap="xs">
          <Button
            testID={`services.lab.${lab.id}`}
            label={isActive ? 'Đang xem' : 'Xem gói'}
            size="sm"
            variant={isActive ? 'secondary' : 'outline'}
            className="flex-1"
            onPress={() => onInspectLab(lab.id)}
          />
          <Button
            testID={`services.compare.toggle.${lab.id}`}
            label={isCompared ? 'Đã chọn' : 'So sánh'}
            size="sm"
            variant={isCompared ? 'primary' : 'outline'}
            className="flex-1"
            onPress={() => onToggleCompare(lab)}
          />
        </HStack>

        {isActive && isLoadingDetail ? (
          <Text variant="caption" tone="muted">
            Đang tải chi tiết và bảng giá Phòng Lab...
          </Text>
        ) : null}

        {isActive && labDetail && labDetail.id === lab.id ? (
          <LabDetailSection
            labDetail={labDetail}
            selectedPackageId={selectedPackageId}
            onSelectPackage={onSelectPackage}
          />
        ) : null}
      </VStack>
    </Card>
  );
}

function ServicesDirectorySection({
  search,
  onChangeSearch,
  appliedFilters,
  filterOpen,
  onToggleFilter,
  onApplyFilters,
  processes,
  formats,
  serviceTypes,
  filteredLabs,
  activeLabId,
  comparedLabIds,
  labDetail,
  isLoadingLabs,
  isLoadingDetail,
  hasError,
  selectedPackageId,
  onResetFilters,
  onInspectLab,
  onToggleCompare,
  onSelectPackage,
}: {
  readonly search: string;
  readonly onChangeSearch: (value: string) => void;
  readonly appliedFilters: DirectoryFilterValues;
  readonly filterOpen: boolean;
  readonly onToggleFilter: () => void;
  readonly onApplyFilters: (filters: DirectoryFilterValues) => void;
  readonly processes: readonly CatalogItemResponse[];
  readonly formats: readonly CatalogItemResponse[];
  readonly serviceTypes: readonly CatalogItemResponse[];
  readonly filteredLabs: readonly PublicFilmLabSummaryResponse[];
  readonly activeLabId: number | null;
  readonly comparedLabIds: ReadonlySet<number>;
  readonly labDetail: PublicFilmLabResponse | null;
  readonly isLoadingLabs: boolean;
  readonly isLoadingDetail: boolean;
  readonly hasError: boolean;
  readonly selectedPackageId: number | null;
  readonly onResetFilters: () => void;
  readonly onInspectLab: (labId: number) => void;
  readonly onToggleCompare: (lab: PublicFilmLabSummaryResponse) => void;
  readonly onSelectPackage: (lab: PublicFilmLabResponse, pkg: PublicServicePackage) => void;
}) {
  return (
    <VStack gap="md">
      <DirectoryFilterPanel
        search={search}
        onChangeSearch={onChangeSearch}
        appliedFilters={appliedFilters}
        expanded={filterOpen}
        serviceTypes={serviceTypes}
        processes={processes}
        formats={formats}
        onToggle={onToggleFilter}
        onApply={onApplyFilters}
      />

      {!isLoadingLabs && !hasError && filteredLabs.length === 0 ? (
        <EmptyState
          testID="services.empty"
          actionTestID="services.reset-filters"
          title="Không tìm thấy Phòng Lab phù hợp"
          description="Hãy thử đặt lại bộ lọc dịch vụ, quy trình hóa chất hoặc khổ phim."
          actionLabel="Xóa bộ lọc"
          icon={<Icon name="search" size="lg" tone="muted" />}
          onAction={onResetFilters}
        />
      ) : (
        filteredLabs.map((lab) => (
          <LabSummaryCard
            key={lab.id}
            lab={lab}
            isActive={activeLabId === lab.id}
            isCompared={comparedLabIds.has(lab.id)}
            labDetail={labDetail}
            isLoadingDetail={isLoadingDetail}
            selectedPackageId={selectedPackageId}
            onInspectLab={onInspectLab}
            onToggleCompare={onToggleCompare}
            onSelectPackage={onSelectPackage}
          />
        ))
      )}
    </VStack>
  );
}

function ServicesStatusBanner({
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
        <Card testID="services.loading" tone="muted">
          <Text variant="secondary" tone="muted">
            Đang tải danh bạ Phòng Lab và gói dịch vụ...
          </Text>
        </Card>
      ) : null}
    </>
  );
}

const INITIAL_LAB_SELECTION_DRAFT: LabSelectionDraft = {
  activeTab: 'directory',
  search: '',
  ...DEFAULT_DIRECTORY_FILTERS,
  selectedLabId: null,
};

function isLabSelectionDraftEmpty(draft: LabSelectionDraft): boolean {
  return (
    draft.activeTab === INITIAL_LAB_SELECTION_DRAFT.activeTab &&
    draft.search.trim().length === 0 &&
    areDirectoryFiltersEqual(draft, DEFAULT_DIRECTORY_FILTERS) &&
    draft.selectedLabId === INITIAL_LAB_SELECTION_DRAFT.selectedLabId
  );
}

function resolveActiveServiceError(
  activeLabId: number | null,
  errors: readonly unknown[],
  detailError: unknown,
): unknown {
  return errors.find(Boolean) ?? (activeLabId !== null ? detailError : null);
}

function refetchErroredServiceQueries(
  queries: readonly { readonly isError: boolean; readonly refetch: () => Promise<unknown> }[],
): void {
  for (const query of queries) {
    if (query.isError) {
      void query.refetch();
    }
  }
}

function resolveCompareFooter({
  activeTab,
  comparedLabs,
  compareNotice,
  onOpenCompare,
  onClearCompare,
}: {
  readonly activeTab: 'directory' | 'booking';
  readonly comparedLabs: readonly PublicFilmLabSummaryResponse[];
  readonly compareNotice: string | null;
  readonly onOpenCompare: () => void;
  readonly onClearCompare: () => void;
}) {
  if (activeTab !== 'directory' || comparedLabs.length === 0) {
    return null;
  }
  return (
    <ServicesCompareTray
      comparedLabs={comparedLabs}
      compareNotice={compareNotice}
      onOpenCompare={onOpenCompare}
      onClearCompare={onClearCompare}
    />
  );
}

function resolveServicesRefreshing(
  isLabsRefetching: boolean,
  activeLabId: number | null,
  isDetailRefetching: boolean,
): boolean {
  return isLabsRefetching || (activeLabId !== null && isDetailRefetching);
}

function useServicesCatalogQueries() {
  const processesQuery = useQuery({
    queryKey: filmLinkQueryKeys.catalogs.processes(),
    queryFn: filmLinkApi.fetchFilmProcesses,
    staleTime: CATALOG_STALE_TIME_MS,
  });

  const formatsQuery = useQuery({
    queryKey: filmLinkQueryKeys.catalogs.formats(),
    queryFn: filmLinkApi.fetchFilmFormats,
    staleTime: CATALOG_STALE_TIME_MS,
  });

  const serviceTypesQuery = useQuery({
    queryKey: filmLinkQueryKeys.catalogs.serviceTypes(),
    queryFn: filmLinkApi.fetchServiceTypes,
    staleTime: CATALOG_STALE_TIME_MS,
  });

  return { processesQuery, formatsQuery, serviceTypesQuery };
}

export function ServicesScreen() {
  const params = useLocalSearchParams<{ tab?: RawRouteParam; labId?: RawRouteParam }>();
  const paramLabId = parsePositiveId(firstRouteParam(params.labId));
  const paramTab = firstRouteParam(params.tab);
  const user = useStore(authStore, (state) => state.user);

  const [tabOverride, setTabOverride] = useState<'directory' | 'booking' | null>(null);
  const [selectedLabIdOverride, setSelectedLabIdOverride] = useState<number | null>(null);
  const [selectedPackage, setSelectedPackage] = useState<PublicServicePackage | null>(null);
  const [search, setSearch] = useState('');
  const [appliedFilters, setAppliedFilters] =
    useState<DirectoryFilterValues>(DEFAULT_DIRECTORY_FILTERS);
  const [filterOpen, setFilterOpen] = useState(false);
  const [comparedLabs, setComparedLabs] = useState<readonly PublicFilmLabSummaryResponse[]>([]);
  const [compareNotice, setCompareNotice] = useState<string | null>(null);
  const [compareModalOpen, setCompareModalOpen] = useState(false);

  const {
    hasRecoverableDraft,
    pendingRetry,
    lastErrorDetail,
    lastSavedAt,
    updateDraft,
    restoreDraft,
    clearDraft,
  } = useDraftPersistence<LabSelectionDraft>({
    flowKey: 'services_lab_selection',
    accountId: user?.id ?? null,
    schema: LabSelectionDraftSchema,
    initialDraft: INITIAL_LAB_SELECTION_DRAFT,
    isEmpty: isLabSelectionDraftEmpty,
  });

  const activeTab = tabOverride ?? (paramTab === 'booking' ? 'booking' : 'directory');
  const activeLabId = selectedLabIdOverride ?? paramLabId;
  const { processesQuery, formatsQuery, serviceTypesQuery } = useServicesCatalogQueries();

  const labSearchParams = buildPublicLabSearchParams({
    ...appliedFilters,
    size: 20,
  });

  const labsQuery = useQuery({
    queryKey: filmLinkQueryKeys.labs.list(labSearchParams),
    queryFn: () => filmLinkApi.searchPublicFilmLabs(labSearchParams),
    staleTime: SIGNED_URL_STALE_TIME_MS,
  });

  const labDetailQuery = useQuery({
    queryKey: filmLinkQueryKeys.labs.detail(activeLabId ?? 0),
    queryFn: () => filmLinkApi.fetchPublicFilmLabDetail(activeLabId ?? 0),
    enabled: activeLabId !== null,
    staleTime: SIGNED_URL_STALE_TIME_MS,
  });

  const handleRefresh = () => {
    void labsQuery.refetch();
    if (activeLabId !== null) {
      void labDetailQuery.refetch();
    }
  };

  useRefreshOnFocus(handleRefresh);

  const filteredLabs = filterPublicLabSummaries(labsQuery.data?.content ?? [], search);
  const resolvedLab = labDetailQuery.data ?? null;
  const resolvedPackage = resolveSelectedPackage(resolvedLab, selectedPackage);
  const activeError = resolveActiveServiceError(
    activeLabId,
    [labsQuery.error, processesQuery.error, formatsQuery.error, serviceTypesQuery.error],
    labDetailQuery.error,
  );
  const isDetailLoadingForBooking =
    activeTab === 'booking' && activeLabId !== null && labDetailQuery.isLoading;

  const handleTabChange = (nextTab: 'directory' | 'booking') => {
    setFilterOpen(false);
    setTabOverride(nextTab);
    updateDraft((prev) => ({ ...prev, activeTab: nextTab }));
  };

  const handleInspectLab = (labId: number) => {
    setSelectedLabIdOverride(labId);
    setSelectedPackage(null);
    updateDraft((prev) => ({ ...prev, selectedLabId: labId }));
  };

  const handleSelectPackage = (lab: PublicFilmLabResponse, pkg: PublicServicePackage) => {
    setSelectedLabIdOverride(lab.id);
    setSelectedPackage(pkg);
    setTabOverride('booking');
    updateDraft((prev) => ({ ...prev, activeTab: 'booking', selectedLabId: lab.id }));
  };

  const handleSearchChange = (nextSearch: string) => {
    setSearch(nextSearch);
    updateDraft((prev) => ({ ...prev, search: nextSearch }));
  };

  const handleToggleFilterPanel = () => {
    if (filterOpen) {
      setFilterOpen(false);
      return;
    }
    Keyboard.dismiss();
    setFilterOpen(true);
  };

  const handleApplyFilters = (nextFilters: DirectoryFilterValues) => {
    setFilterOpen(false);
    if (areDirectoryFiltersEqual(nextFilters, appliedFilters)) {
      if (labsQuery.isError) {
        void labsQuery.refetch();
      }
      return;
    }
    setAppliedFilters(nextFilters);
    updateDraft((prev) => ({ ...prev, ...nextFilters }));
  };

  const handleResetFilters = () => {
    setSearch('');
    setAppliedFilters(DEFAULT_DIRECTORY_FILTERS);
    setFilterOpen(false);
    updateDraft((prev) => ({ ...prev, search: '', ...DEFAULT_DIRECTORY_FILTERS }));
  };

  const handleRestoreDirectoryDraft = () => {
    const restored = restoreDraft();
    if (!restored) {
      return;
    }
    setFilterOpen(false);
    setTabOverride(restored.activeTab);
    setSelectedLabIdOverride(restored.selectedLabId);
    setSearch(restored.search);
    setAppliedFilters({
      serviceTypeId: restored.serviceTypeId,
      processId: restored.processId,
      formatId: restored.formatId,
      sort: restored.sort,
    });
  };

  const handleRetry = () => {
    refetchErroredServiceQueries([
      labsQuery,
      processesQuery,
      formatsQuery,
      serviceTypesQuery,
      ...(activeLabId !== null ? [labDetailQuery] : []),
    ]);
  };

  const handleOrderCreated = () => {
    setSelectedPackage(null);
    setSelectedLabIdOverride(null);
    void clearDraft();
    router.push('/(tabs)/orders');
  };

  const handleToggleCompare = (lab: PublicFilmLabSummaryResponse) => {
    const result = toggleCompareLab(comparedLabs, lab);
    setComparedLabs(result.labs);
    setCompareNotice(
      result.limitReached ? 'Chỉ chọn tối đa 3 Phòng Lab để so sánh cùng lúc.' : null,
    );
  };

  const handleRemoveCompareLab = (labId: number) => {
    const nextLabs = comparedLabs.filter((item) => item.id !== labId);
    setComparedLabs(nextLabs);
    setCompareNotice(null);
    if (nextLabs.length < MIN_COMPARE_LABS) {
      setCompareModalOpen(false);
    }
  };

  const handleClearCompare = () => {
    setComparedLabs([]);
    setCompareNotice(null);
    setCompareModalOpen(false);
  };

  const handleSelectPackageFromCompare = (
    lab: PublicFilmLabResponse,
    pkg: PublicServicePackage,
  ) => {
    setCompareModalOpen(false);
    handleSelectPackage(lab, pkg);
  };

  const comparedLabIds = new Set(comparedLabs.map((lab) => lab.id));
  const processes = processesQuery.data ?? [];
  const formats = formatsQuery.data ?? [];
  const serviceTypes = serviceTypesQuery.data ?? [];
  const compareFooter = resolveCompareFooter({
    activeTab,
    comparedLabs,
    compareNotice,
    onOpenCompare: () => {
      setCompareNotice(null);
      setCompareModalOpen(true);
    },
    onClearCompare: handleClearCompare,
  });

  return (
    <Screen
      testID="services.screen"
      scroll
      edges="top"
      footer={compareFooter}
      refreshing={resolveServicesRefreshing(
        labsQuery.isRefetching,
        activeLabId,
        labDetailQuery.isRefetching,
      )}
      onRefresh={handleRefresh}
    >
      <VStack gap="md">
        <VStack gap="none" className="pt-2">
          <Text variant="title">Dịch vụ Phòng Lab</Text>
          <Text variant="caption" tone="muted">
            Tìm phòng tối xác minh & Đặt lịch tráng scan
          </Text>
        </VStack>

        <SegmentedControl
          testIDPrefix="services.tab"
          options={[
            { value: 'directory', label: 'Danh bạ Lab', count: filteredLabs.length },
            { value: 'booking', label: 'Phiếu đặt tráng scan' },
          ]}
          value={activeTab}
          onChange={handleTabChange}
        />

        <ServicesStatusBanner
          error={activeError}
          isLoading={labsQuery.isLoading || isDetailLoadingForBooking}
          onRetry={handleRetry}
        />

        {activeTab === 'directory' ? (
          <VStack gap="md">
            <DraftRecoveryBanner
              testID="services.directory.draft-recovery"
              visible={hasRecoverableDraft}
              pendingRetry={pendingRetry}
              lastErrorDetail={lastErrorDetail}
              lastSavedAt={lastSavedAt}
              onRestore={handleRestoreDirectoryDraft}
              onDiscard={() => void clearDraft()}
            />
            <ServicesDirectorySection
              search={search}
              onChangeSearch={handleSearchChange}
              appliedFilters={appliedFilters}
              filterOpen={filterOpen}
              onToggleFilter={handleToggleFilterPanel}
              onApplyFilters={handleApplyFilters}
              processes={processes}
              formats={formats}
              serviceTypes={serviceTypes}
              filteredLabs={filteredLabs}
              activeLabId={activeLabId}
              comparedLabIds={comparedLabIds}
              labDetail={resolvedLab}
              isLoadingLabs={labsQuery.isLoading}
              isLoadingDetail={labDetailQuery.isLoading}
              hasError={Boolean(activeError)}
              selectedPackageId={resolvedPackage?.id ?? null}
              onResetFilters={handleResetFilters}
              onInspectLab={handleInspectLab}
              onToggleCompare={handleToggleCompare}
              onSelectPackage={handleSelectPackage}
            />
          </VStack>
        ) : (
          <BookingWizardSection
            selectedLab={resolvedLab}
            selectedPackage={resolvedPackage}
            onChooseLab={() => handleTabChange('directory')}
            onOrderCreated={handleOrderCreated}
          />
        )}
      </VStack>

      <LabCompareModal
        visible={compareModalOpen}
        labs={comparedLabs}
        initialContext={{
          serviceTypeId: appliedFilters.serviceTypeId,
          processId: appliedFilters.processId,
          formatId: appliedFilters.formatId,
        }}
        serviceTypes={serviceTypes}
        processes={processes}
        formats={formats}
        onRemoveLab={handleRemoveCompareLab}
        onSelectPackage={handleSelectPackageFromCompare}
        onClose={() => setCompareModalOpen(false)}
      />
    </Screen>
  );
}
