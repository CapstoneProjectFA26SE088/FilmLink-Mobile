import { router, useLocalSearchParams } from 'expo-router';
import { useCallback, useMemo, useState } from 'react';
import { Keyboard } from 'react-native';
import type {
  PublicFilmLabResponse,
  PublicFilmLabSummaryResponse,
  PublicServicePackage,
} from '@/shared/api';
import { authStore, type LabSelectionDraft, LabSelectionDraftSchema } from '@/shared/domain';
import { useDraftPersistence, useRefreshOnFocus } from '@/shared/hooks';
import { firstRouteParam, type RawRouteParam, useStore } from '@/shared/lib';
import { PermissionRationaleModal, Screen, VirtualizedScreenList, VStack } from '@/shared/ui';
import {
  areDirectoryFiltersEqual,
  DEFAULT_DIRECTORY_FILTERS,
  type DirectoryFilterValues,
  filterPublicLabSummaries,
} from '../model/directory-filters';
import { useLabMapDetailsQueries } from '../queries/useLabMapDetailsQueries';
import {
  INITIAL_LAB_SELECTION_DRAFT,
  isLabSelectionDraftEmpty,
  parsePositiveLabParam,
  useServicesCatalogQueries,
  useServicesDirectoryQueries,
} from '../queries/useServicesQueries';
import { BookingWizardSection } from './BookingWizardSection';
import {
  ServicesDirectoryHeader,
  ServicesModalsFooter,
  ServicesTopHeader,
} from './ServicesScreenChrome';
import {
  findLabSummaryById,
  LabSummaryCard,
  refetchErroredServiceQueries,
  resolveActiveServiceError,
  resolveDirectoryInitialTab,
  resolveMatchingLabDetail,
  resolveSelectedPackage,
  resolveServicesRefreshing,
  resolveServicesTopLoading,
  restoreDirectoryFilterValues,
  ServicesDirectoryEmpty,
  useLabComparisonTray,
} from './ServicesScreenParts';
import { useServicesLocationControls } from './useServicesLocationControls';

function shouldLoadAdvancedCatalog(
  filterOpen: boolean,
  activeTab: 'directory' | 'booking',
  compareModalOpen: boolean,
): boolean {
  return filterOpen || activeTab === 'booking' || compareModalOpen;
}

export function ServicesScreen() {
  const params = useLocalSearchParams<{ tab?: RawRouteParam; labId?: RawRouteParam }>();
  const paramLabId = parsePositiveLabParam(firstRouteParam(params.labId));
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

  const tray = useLabComparisonTray();
  const draftState = useDraftPersistence<LabSelectionDraft>({
    flowKey: 'services_lab_selection',
    accountId: user?.id ?? null,
    schema: LabSelectionDraftSchema,
    initialDraft: INITIAL_LAB_SELECTION_DRAFT,
    isEmpty: isLabSelectionDraftEmpty,
  });
  const { updateDraft, restoreDraft, clearDraft } = draftState;
  const {
    viewMode,
    locating,
    locationError,
    permissionModalProps,
    clearLocationError,
    requestCurrentLocation: handleRequestCurrentLocation,
    clearLocation: handleClearLocation,
    changeViewMode: handleChangeViewMode,
  } = useServicesLocationControls({ appliedFilters, setAppliedFilters, updateDraft });

  const activeTab = tabOverride ?? resolveDirectoryInitialTab(paramTab);
  const activeLabId = selectedLabIdOverride ?? paramLabId;
  const { processesQuery, formatsQuery, serviceTypesQuery } = useServicesCatalogQueries({
    includeAdvanced: shouldLoadAdvancedCatalog(filterOpen, activeTab, tray.compareModalOpen),
  });
  const { labsQuery, labDetailQuery } = useServicesDirectoryQueries({
    appliedFilters,
    activeLabId,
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
  const { detailsById: mapDetailsById, isLoading: isMapDetailsLoading } = useLabMapDetailsQueries({
    labs: filteredLabs,
    enabled: activeTab === 'directory' && viewMode === 'map',
  });
  const resolvedLab = labDetailQuery.data ?? null;
  const resolvedPackage = resolveSelectedPackage(resolvedLab, selectedPackage);
  const activeError = resolveActiveServiceError(
    activeLabId,
    [labsQuery.error, processesQuery.error, formatsQuery.error, serviceTypesQuery.error],
    labDetailQuery.error,
  );
  const isTopLoading = resolveServicesTopLoading({
    isLabsLoading: labsQuery.isLoading,
    activeTab,
    activeLabId,
    isDetailLoading: labDetailQuery.isLoading,
  });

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
      clearLocationError();
      if (areDirectoryFiltersEqual(nextFilters, appliedFilters)) {
        if (labsQuery.isError) {
          void labsQuery.refetch();
        }
        return;
      }
      setAppliedFilters(nextFilters);
      updateDraft((prev) => ({ ...prev, ...nextFilters }));
    },
    [appliedFilters, clearLocationError, labsQuery.isError, labsQuery.refetch, updateDraft],
  );

  const handleQuickChangeSort = useCallback(
    (sort: DirectoryFilterValues['sort']) => {
      setAppliedFilters((prev) => {
        updateDraft((draft) => ({ ...draft, sort }));
        return { ...prev, sort };
      });
    },
    [updateDraft],
  );

  const handleQuickChangeProcessId = useCallback(
    (processId: number | 'ALL') => {
      setAppliedFilters((prev) => {
        updateDraft((draft) => ({ ...draft, processId }));
        return { ...prev, processId };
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
    setAppliedFilters(restoreDirectoryFilterValues(restored));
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

  const keyExtractor = useCallback((lab: PublicFilmLabSummaryResponse) => String(lab.id), []);
  const renderDirectoryItem = useCallback(
    ({ item: lab }: { readonly item: PublicFilmLabSummaryResponse }) => (
      <LabSummaryCard
        lab={lab}
        isCompared={tray.comparedLabIds.has(lab.id)}
        onInspectLab={handleInspectLab}
        onToggleCompare={tray.handleToggleCompare}
      />
    ),
    [handleInspectLab, tray.comparedLabIds, tray.handleToggleCompare],
  );

  const inspectedLabSummary = findLabSummaryById(labContent, activeLabId);
  const showEmptyDirectory = !labsQuery.isLoading && !activeError && viewMode === 'list';

  const footerContent = (
    <>
      <ServicesModalsFooter
        activeTab={activeTab}
        comparedLabs={tray.comparedLabs}
        compareNotice={tray.compareNotice}
        compareModalOpen={tray.compareModalOpen}
        onOpenCompare={tray.openCompareModal}
        onClearCompare={tray.handleClearCompare}
        onRemoveCompareLab={tray.handleRemoveCompareLab}
        onCloseCompare={tray.closeCompareModal}
        detailModalOpen={detailModalOpen}
        inspectedLabSummary={inspectedLabSummary}
        matchingLabDetail={resolveMatchingLabDetail(resolvedLab, activeLabId)}
        isDetailLoading={labDetailQuery.isLoading}
        detailError={labDetailQuery.error}
        selectedPackageId={resolvedPackage?.id ?? null}
        onRetryDetail={() => void labDetailQuery.refetch()}
        onSelectPackage={handleSelectPackage}
        onSelectPackageFromCompare={(lab, pkg) => {
          tray.closeCompareModal();
          handleSelectPackage(lab, pkg);
        }}
        onCloseDetail={() => setDetailModalOpen(false)}
        appliedFilters={appliedFilters}
        serviceTypes={serviceTypesQuery.data ?? []}
        processes={processesQuery.data ?? []}
        formats={formatsQuery.data ?? []}
        recommendationsOpen={recommendationsOpen}
        onInspectLab={handleInspectLab}
        onCloseRecommendations={() => setRecommendationsOpen(false)}
      />
      <PermissionRationaleModal {...permissionModalProps} />
    </>
  );

  const refreshing = resolveServicesRefreshing(
    labsQuery.isRefetching,
    activeLabId,
    labDetailQuery.isRefetching,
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
        extraData={tray.comparedLabIds}
        keyExtractor={keyExtractor}
        ListHeaderComponent={
          <ServicesDirectoryHeader
            filteredCount={filteredLabs.length}
            activeTab={activeTab}
            activeError={activeError}
            isLoading={isTopLoading}
            onTabChange={handleTabChange}
            onRetry={handleRetry}
            hasRecoverableDraft={draftState.hasRecoverableDraft}
            pendingRetry={draftState.pendingRetry}
            lastErrorDetail={draftState.lastErrorDetail}
            lastSavedAt={draftState.lastSavedAt}
            onRestoreDraft={handleRestoreDirectoryDraft}
            onDiscardDraft={() => void clearDraft()}
            search={search}
            onChangeSearch={handleSearchChange}
            appliedFilters={appliedFilters}
            filterOpen={filterOpen}
            serviceTypes={serviceTypesQuery.data ?? []}
            processes={processesQuery.data ?? []}
            formats={formatsQuery.data ?? []}
            viewMode={viewMode}
            onChangeViewMode={handleChangeViewMode}
            labs={filteredLabs}
            mapDetailsById={mapDetailsById}
            isMapDetailsLoading={isMapDetailsLoading}
            locating={locating}
            locationError={locationError}
            onRequestCurrentLocation={handleRequestCurrentLocation}
            onClearLocation={handleClearLocation}
            onToggleFilter={handleToggleFilterPanel}
            onApplyFilters={handleApplyFilters}
            onQuickChangeSort={handleQuickChangeSort}
            onQuickChangeProcessId={handleQuickChangeProcessId}
            onOpenRecommendations={() => setRecommendationsOpen(true)}
            onInspectLab={handleInspectLab}
          />
        }
        ListEmptyComponent={
          <ServicesDirectoryEmpty show={showEmptyDirectory} onReset={handleResetFilters} />
        }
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
        <ServicesTopHeader
          filteredCount={filteredLabs.length}
          activeTab={activeTab}
          activeError={activeError}
          isLoading={isTopLoading}
          onTabChange={handleTabChange}
          onRetry={handleRetry}
        />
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
