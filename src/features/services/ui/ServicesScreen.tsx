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
  resolveDirectoryLabs,
} from '../model/directory-filters';
import { countLabsByProvince } from '../model/vietnam-provinces';
import {
  INITIAL_LAB_SELECTION_DRAFT,
  isLabSelectionDraftEmpty,
  parsePositiveLabParam,
  shouldLoadAdvancedCatalog,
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
    locating,
    locationError,
    permissionModalProps,
    clearLocationError,
    requestCurrentLocation: handleRequestCurrentLocation,
  } = useServicesLocationControls({ setAppliedFilters, updateDraft });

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
  const labCountsByProvince = useMemo(() => countLabsByProvince(labContent), [labContent]);
  const resolvedDirectory = useMemo(
    () => resolveDirectoryLabs(labContent, search, appliedFilters),
    [appliedFilters, labContent, search],
  );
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
  const listExtraData = useMemo(
    () => ({
      compared: tray.comparedLabIds,
      mode: resolvedDirectory.distanceMode,
      est: resolvedDirectory.estimatedDistanceByLabId,
    }),
    [
      resolvedDirectory.distanceMode,
      resolvedDirectory.estimatedDistanceByLabId,
      tray.comparedLabIds,
    ],
  );
  const renderDirectoryItem = useCallback(
    ({ item: lab }: { readonly item: PublicFilmLabSummaryResponse }) => (
      <LabSummaryCard
        lab={lab}
        isCompared={tray.comparedLabIds.has(lab.id)}
        distanceMode={resolvedDirectory.distanceMode}
        estimatedDistanceKm={resolvedDirectory.estimatedDistanceByLabId.get(lab.id) ?? null}
        onInspectLab={handleInspectLab}
        onToggleCompare={tray.handleToggleCompare}
      />
    ),
    [
      handleInspectLab,
      resolvedDirectory.distanceMode,
      resolvedDirectory.estimatedDistanceByLabId,
      tray.comparedLabIds,
      tray.handleToggleCompare,
    ],
  );

  const inspectedLabSummary = findLabSummaryById(labContent, activeLabId);
  const showEmptyDirectory = !labsQuery.isLoading && !activeError;

  const footerContent = (
    <>
      <ServicesModalsFooter
        activeTab={activeTab}
        tray={tray}
        detailModalOpen={detailModalOpen}
        inspectedLabSummary={inspectedLabSummary}
        matchingLabDetail={resolveMatchingLabDetail(resolvedLab, activeLabId)}
        isDetailLoading={labDetailQuery.isLoading}
        detailError={labDetailQuery.error}
        selectedPackageId={resolvedPackage?.id ?? null}
        locating={locating}
        onRequestCurrentLocation={() => handleRequestCurrentLocation()}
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
        data={resolvedDirectory.labs}
        extraData={listExtraData}
        keyExtractor={keyExtractor}
        ListHeaderComponent={
          <ServicesDirectoryHeader
            directory={resolvedDirectory}
            activeTab={activeTab}
            activeError={activeError}
            isLoading={isTopLoading}
            onTabChange={handleTabChange}
            onRetry={handleRetry}
            draft={draftState}
            onRestoreDraft={handleRestoreDirectoryDraft}
            onDiscardDraft={() => void clearDraft()}
            search={search}
            onChangeSearch={handleSearchChange}
            appliedFilters={appliedFilters}
            filterOpen={filterOpen}
            serviceTypes={serviceTypesQuery.data ?? []}
            processes={processesQuery.data ?? []}
            formats={formatsQuery.data ?? []}
            labCountsByProvince={labCountsByProvince}
            locating={locating}
            locationError={locationError}
            onRequestCurrentLocation={handleRequestCurrentLocation}
            onToggleFilter={handleToggleFilterPanel}
            onApplyFilters={handleApplyFilters}
            onQuickChangeSort={handleQuickChangeSort}
            onQuickChangeProcessId={handleQuickChangeProcessId}
            onOpenRecommendations={() => setRecommendationsOpen(true)}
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
          filteredCount={resolvedDirectory.labs.length}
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
