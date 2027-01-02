import { useLocalSearchParams } from 'expo-router';
import type { Dispatch, SetStateAction } from 'react';
import type { CatalogItemResponse } from '@/shared/api';
import type { LabSelectionDraft } from '@/shared/domain';
import { useOnSignal } from '@/shared/hooks';
import { firstRouteParam, type RawRouteParam } from '@/shared/lib';
import type { DirectoryFilterValues } from '../model/directory-filters';
import { matchCatalogProcessIdByCode } from '../model/services';
import { parsePositiveLabParam } from '../queries/useServicesQueries';

export function useServicesRouteSignals({
  processes,
  setTabOverride,
  setFilterOpen,
  setDetailModalOpen,
  setSelectedLabIdOverride,
  setRecommendationsOpen,
  setAppliedFilters,
  updateDraft,
}: {
  readonly processes: readonly CatalogItemResponse[];
  readonly setTabOverride: Dispatch<SetStateAction<'directory' | 'booking' | null>>;
  readonly setFilterOpen: Dispatch<SetStateAction<boolean>>;
  readonly setDetailModalOpen: Dispatch<SetStateAction<boolean>>;
  readonly setSelectedLabIdOverride: Dispatch<SetStateAction<number | null>>;
  readonly setRecommendationsOpen: Dispatch<SetStateAction<boolean>>;
  readonly setAppliedFilters: Dispatch<SetStateAction<DirectoryFilterValues>>;
  readonly updateDraft: (updater: (prev: LabSelectionDraft) => LabSelectionDraft) => void;
}) {
  const params = useLocalSearchParams<{
    tab?: RawRouteParam;
    labId?: RawRouteParam;
    process?: RawRouteParam;
    recommendations?: RawRouteParam;
    reorder?: RawRouteParam;
  }>();

  const paramLabId = parsePositiveLabParam(firstRouteParam(params.labId));
  const paramTab = firstRouteParam(params.tab);
  const reorderOrderId = parsePositiveLabParam(firstRouteParam(params.reorder));

  useOnSignal(
    firstRouteParam(params.process),
    (rawProcess) => {
      const matchedId = matchCatalogProcessIdByCode(processes, rawProcess);
      if (matchedId === null) {
        return;
      }
      setFilterOpen(false);
      setDetailModalOpen(false);
      setTabOverride('directory');
      setAppliedFilters((prev) => ({ ...prev, processId: matchedId }));
      updateDraft((prev) => ({ ...prev, activeTab: 'directory', processId: matchedId }));
    },
    { ready: processes.length > 0 },
  );

  useOnSignal(firstRouteParam(params.recommendations), () => {
    setFilterOpen(false);
    setDetailModalOpen(false);
    setTabOverride('directory');
    setRecommendationsOpen(true);
  });

  useOnSignal(firstRouteParam(params.reorder), () => {
    setFilterOpen(false);
    setDetailModalOpen(false);
    setTabOverride('booking');
    if (paramLabId !== null) {
      setSelectedLabIdOverride(paramLabId);
    }
  });

  return { paramLabId, paramTab, reorderOrderId };
}
