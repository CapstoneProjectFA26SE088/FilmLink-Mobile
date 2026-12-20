import { useQuery } from '@tanstack/react-query';
import { router, useLocalSearchParams } from 'expo-router';
import { memo, useCallback, useMemo, useState } from 'react';
import { Keyboard, View } from 'react-native';
import {
  CATALOG_STALE_TIME_MS,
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
  Button,
  Card,
  CardPressArea,
  DraftRecoveryBanner,
  EmptyState,
  HStack,
  Icon,
  Screen,
  SegmentedControl,
  Text,
  VirtualizedScreenList,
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
import { mapServiceApiError } from '../model/services';
import { BookingWizardSection } from './BookingWizardSection';
import { DirectoryFilterPanel } from './DirectoryFilterPanel';
import { LabCompareModal } from './LabCompareModal';
import { LabDetailModal } from './LabDetailModal';
import { LabRecommendationsModal } from './LabRecommendationsModal';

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

const LabSummaryCard = memo(function LabSummaryCard({
  lab,
  isCompared,
  onInspectLab,
  onToggleCompare,
}: {
  readonly lab: PublicFilmLabSummaryResponse;
  readonly isCompared: boolean;
  readonly onInspectLab: (labId: number) => void;
  readonly onToggleCompare: (lab: PublicFilmLabSummaryResponse) => void;
}) {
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

function ServicesDirectoryEmpty({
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

function useLabComparisonTray() {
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

function resolveMatchingLabDetail(
  labDetail: PublicFilmLabResponse | null,
  activeLabId: number | null,
): PublicFilmLabResponse | null {
  return labDetail?.id === activeLabId ? labDetail : null;
}

function extractFilterCoords(
  filters: DirectoryFilterValues,
): { readonly lat: number; readonly lng: number } | null {
  if (typeof filters.lat === 'number' && typeof filters.lng === 'number') {
    return { lat: filters.lat, lng: filters.lng };
  }
  return null;
}

export function ServicesScreen() {
  const params = useLocalSearchParams<{ tab?: RawRouteParam; labId?: RawRouteParam }>();
  const paramLabId = parsePositiveId(firstRouteParam(params.labId));
  const paramTab = firstRouteParam(params.tab);
  const user = useStore(authStore, (state) => state.user);

  const [tabOverride, setTabOverride] = useState<'directory' | 'booking' | null>(null);
  const [selectedLabIdOverride, setSelectedLabIdOverride] = useState<number | null>(null);
  const [detailModalOpen, setDetailModalOpen] = useState(false);
  const [selectedPackage, setSelectedPackage] = useState<PublicServicePackage | null>(null);
  const [search, setSearch] = useState('');
  const [appliedFilters, setAppliedFilters] =
    useState<DirectoryFilterValues>(DEFAULT_DIRECTORY_FILTERS);
  const [filterOpen, setFilterOpen] = useState(false);
  const [recommendationsOpen, setRecommendationsOpen] = useState(false);

  const {
    comparedLabs,
    comparedLabIds,
    compareNotice,
    compareModalOpen,
    handleToggleCompare,
    handleRemoveCompareLab,
    handleClearCompare,
    openCompareModal,
    closeCompareModal,
  } = useLabComparisonTray();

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

  const handleRefresh = useCallback(() => {
    void labsQuery.refetch();
    if (activeLabId !== null) {
      void labDetailQuery.refetch();
    }
  }, [activeLabId, labDetailQuery.refetch, labsQuery.refetch]);

  useRefreshOnFocus(handleRefresh);

  const labContent = labsQuery.data?.content ?? [];
  const filteredLabs = useMemo(
    () => filterPublicLabSummaries(labContent, search),
    [labContent, search],
  );
  const resolvedLab = labDetailQuery.data ?? null;
  const resolvedPackage = resolveSelectedPackage(resolvedLab, selectedPackage);
  const activeError = resolveActiveServiceError(
    activeLabId,
    [labsQuery.error, processesQuery.error, formatsQuery.error, serviceTypesQuery.error],
    labDetailQuery.error,
  );
  const isDetailLoadingForBooking =
    activeTab === 'booking' && activeLabId !== null && labDetailQuery.isLoading;

  const handleTabChange = useCallback(
    (nextTab: 'directory' | 'booking') => {
      setFilterOpen(false);
      setDetailModalOpen(false);
      setTabOverride(nextTab);
      updateDraft((prev) => ({ ...prev, activeTab: nextTab }));
    },
    [updateDraft],
  );

  const handleInspectLab = useCallback(
    (labId: number) => {
      setSelectedLabIdOverride(labId);
      setSelectedPackage(null);
      setDetailModalOpen(true);
      updateDraft((prev) => ({ ...prev, selectedLabId: labId }));
    },
    [updateDraft],
  );

  const handleSelectPackage = useCallback(
    (lab: PublicFilmLabResponse, pkg: PublicServicePackage) => {
      setDetailModalOpen(false);
      setSelectedLabIdOverride(lab.id);
      setSelectedPackage(pkg);
      setTabOverride('booking');
      updateDraft((prev) => ({ ...prev, activeTab: 'booking', selectedLabId: lab.id }));
    },
    [updateDraft],
  );

  const handleSearchChange = useCallback(
    (nextSearch: string) => {
      setSearch(nextSearch);
      updateDraft((prev) => ({ ...prev, search: nextSearch }));
    },
    [updateDraft],
  );

  const handleToggleFilterPanel = useCallback(() => {
    setFilterOpen((prev) => {
      if (!prev) {
        Keyboard.dismiss();
      }
      return !prev;
    });
  }, []);

  const handleApplyFilters = useCallback(
    (nextFilters: DirectoryFilterValues) => {
      setFilterOpen(false);
      if (areDirectoryFiltersEqual(nextFilters, appliedFilters)) {
        if (labsQuery.isError) {
          void labsQuery.refetch();
        }
        return;
      }
      setAppliedFilters(nextFilters);
      updateDraft((prev) => ({ ...prev, ...nextFilters }));
    },
    [appliedFilters, labsQuery.isError, labsQuery.refetch, updateDraft],
  );

  const handleQuickChangeSort = useCallback(
    (sort: DirectoryFilterValues['sort']) => {
      setAppliedFilters((prev) => {
        const next = { ...prev, sort };
        updateDraft((draft) => ({ ...draft, sort }));
        return next;
      });
    },
    [updateDraft],
  );

  const handleQuickChangeProcessId = useCallback(
    (processId: number | 'ALL') => {
      setAppliedFilters((prev) => {
        const next = { ...prev, processId };
        updateDraft((draft) => ({ ...draft, processId }));
        return next;
      });
    },
    [updateDraft],
  );

  const handleResetFilters = useCallback(() => {
    setSearch('');
    setAppliedFilters(DEFAULT_DIRECTORY_FILTERS);
    setFilterOpen(false);
    updateDraft((prev) => ({ ...prev, search: '', ...DEFAULT_DIRECTORY_FILTERS }));
  }, [updateDraft]);

  const handleRestoreDirectoryDraft = useCallback(() => {
    const restored = restoreDraft();
    if (!restored) {
      return;
    }
    setFilterOpen(false);
    setTabOverride(restored.activeTab);
    setSelectedLabIdOverride(restored.selectedLabId);
    setDetailModalOpen(restored.activeTab === 'directory' && restored.selectedLabId !== null);
    setSearch(restored.search);
    setAppliedFilters({
      serviceTypeId: restored.serviceTypeId,
      processId: restored.processId,
      formatId: restored.formatId,
      sort: restored.sort,
    });
  }, [restoreDraft]);

  const handleRetry = useCallback(() => {
    refetchErroredServiceQueries([
      labsQuery,
      processesQuery,
      formatsQuery,
      serviceTypesQuery,
      ...(activeLabId !== null ? [labDetailQuery] : []),
    ]);
  }, [activeLabId, formatsQuery, labDetailQuery, labsQuery, processesQuery, serviceTypesQuery]);

  const handleOrderCreated = useCallback(() => {
    setSelectedPackage(null);
    setSelectedLabIdOverride(null);
    setDetailModalOpen(false);
    void clearDraft();
    router.push('/(tabs)/orders');
  }, [clearDraft]);

  const handleSelectPackageFromCompare = useCallback(
    (lab: PublicFilmLabResponse, pkg: PublicServicePackage) => {
      closeCompareModal();
      handleSelectPackage(lab, pkg);
    },
    [closeCompareModal, handleSelectPackage],
  );

  const inspectedLabSummary = useMemo(
    () => labContent.find((lab) => lab.id === activeLabId) ?? null,
    [activeLabId, labContent],
  );
  const matchingLabDetail = resolveMatchingLabDetail(resolvedLab, activeLabId);
  const processes = processesQuery.data ?? [];
  const formats = formatsQuery.data ?? [];
  const serviceTypes = serviceTypesQuery.data ?? [];
  const compareFooter = resolveCompareFooter({
    activeTab,
    comparedLabs,
    compareNotice,
    onOpenCompare: openCompareModal,
    onClearCompare: handleClearCompare,
  });

  const refreshing = resolveServicesRefreshing(
    labsQuery.isRefetching,
    activeLabId,
    labDetailQuery.isRefetching,
  );

  const footerContent = (
    <>
      {compareFooter}
      <LabDetailModal
        visible={detailModalOpen && activeTab === 'directory'}
        labSummary={inspectedLabSummary}
        labDetail={matchingLabDetail}
        isLoading={labDetailQuery.isLoading}
        error={labDetailQuery.error}
        selectedPackageId={resolvedPackage?.id ?? null}
        onRetry={() => void labDetailQuery.refetch()}
        onSelectPackage={handleSelectPackage}
        onClose={() => setDetailModalOpen(false)}
      />
      <LabCompareModal
        visible={compareModalOpen}
        labs={comparedLabs}
        initialContext={{
          serviceTypeId: appliedFilters.serviceTypeId,
          processId: appliedFilters.processId,
          formatId: appliedFilters.formatId,
        }}
        coords={extractFilterCoords(appliedFilters)}
        serviceTypes={serviceTypes}
        processes={processes}
        formats={formats}
        onRemoveLab={handleRemoveCompareLab}
        onSelectPackage={handleSelectPackageFromCompare}
        onClose={closeCompareModal}
      />
      <LabRecommendationsModal
        visible={recommendationsOpen}
        filmFormatId={appliedFilters.formatId}
        filmProcessId={appliedFilters.processId}
        lat={appliedFilters.lat}
        lng={appliedFilters.lng}
        radiusKm={appliedFilters.radiusKm}
        onInspectLab={handleInspectLab}
        onClose={() => setRecommendationsOpen(false)}
      />
    </>
  );

  const sharedTopSection = useMemo(
    () => (
      <>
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
      </>
    ),
    [
      activeError,
      activeTab,
      filteredLabs.length,
      handleRetry,
      handleTabChange,
      isDetailLoadingForBooking,
      labsQuery.isLoading,
    ],
  );

  const directoryHeader = useMemo(
    () => (
      <VStack gap="md" className="pb-3">
        {sharedTopSection}
        <DraftRecoveryBanner
          testID="services.directory.draft-recovery"
          visible={hasRecoverableDraft}
          pendingRetry={pendingRetry}
          lastErrorDetail={lastErrorDetail}
          lastSavedAt={lastSavedAt}
          onRestore={handleRestoreDirectoryDraft}
          onDiscard={() => void clearDraft()}
        />
        <DirectoryFilterPanel
          search={search}
          onChangeSearch={handleSearchChange}
          appliedFilters={appliedFilters}
          expanded={filterOpen}
          serviceTypes={serviceTypes}
          processes={processes}
          formats={formats}
          onToggle={handleToggleFilterPanel}
          onApply={handleApplyFilters}
          onQuickChangeSort={handleQuickChangeSort}
          onQuickChangeProcessId={handleQuickChangeProcessId}
        />
        <Button
          testID="services.recommendations.open"
          label="AI Gợi ý Lab phù hợp"
          size="sm"
          variant="secondary"
          icon={<Icon name="sparkles-outline" size="xs" tone="brand" />}
          onPress={() => setRecommendationsOpen(true)}
        />
      </VStack>
    ),
    [
      appliedFilters,
      clearDraft,
      filterOpen,
      formats,
      handleApplyFilters,
      handleQuickChangeProcessId,
      handleQuickChangeSort,
      handleRestoreDirectoryDraft,
      handleSearchChange,
      handleToggleFilterPanel,
      hasRecoverableDraft,
      lastErrorDetail,
      lastSavedAt,
      pendingRetry,
      processes,
      search,
      serviceTypes,
      sharedTopSection,
    ],
  );

  const directoryEmpty = useMemo(
    () => (
      <ServicesDirectoryEmpty
        show={!labsQuery.isLoading && !activeError}
        onReset={handleResetFilters}
      />
    ),
    [activeError, handleResetFilters, labsQuery.isLoading],
  );

  const keyExtractor = useCallback((lab: PublicFilmLabSummaryResponse) => String(lab.id), []);
  const renderDirectoryItem = useCallback(
    ({ item: lab }: { readonly item: PublicFilmLabSummaryResponse }) => (
      <LabSummaryCard
        lab={lab}
        isCompared={comparedLabIds.has(lab.id)}
        onInspectLab={handleInspectLab}
        onToggleCompare={handleToggleCompare}
      />
    ),
    [comparedLabIds, handleInspectLab, handleToggleCompare],
  );

  if (activeTab === 'directory') {
    return (
      <VirtualizedScreenList
        testID="services.screen"
        edges="top"
        numColumns={2}
        footer={footerContent}
        refreshing={refreshing}
        onRefresh={handleRefresh}
        data={filteredLabs}
        extraData={comparedLabIds}
        keyExtractor={keyExtractor}
        ListHeaderComponent={directoryHeader}
        ListEmptyComponent={directoryEmpty}
        renderItem={renderDirectoryItem}
      />
    );
  }

  return (
    <Screen
      testID="services.screen"
      scroll
      edges="top"
      footer={footerContent}
      refreshing={refreshing}
      onRefresh={handleRefresh}
    >
      <VStack gap="md">
        {sharedTopSection}
        <BookingWizardSection
          selectedLab={resolvedLab}
          selectedPackage={resolvedPackage}
          onChooseLab={() => handleTabChange('directory')}
          onOrderCreated={handleOrderCreated}
        />
      </VStack>
    </Screen>
  );
}
