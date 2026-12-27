import { useQuery } from '@tanstack/react-query';
import {
  CATALOG_STALE_TIME_MS,
  filmLinkApi,
  filmLinkQueryKeys,
  SIGNED_URL_STALE_TIME_MS,
} from '@/shared/api';
import type { LabSelectionDraft } from '@/shared/domain';
import {
  areDirectoryFiltersEqual,
  buildPublicLabSearchParams,
  DEFAULT_DIRECTORY_FILTERS,
  type DirectoryFilterValues,
} from '../model/directory-filters';

export const SERVICES_LABS_PAGE_SIZE = 100;

export const INITIAL_LAB_SELECTION_DRAFT: LabSelectionDraft = {
  activeTab: 'directory',
  search: '',
  ...DEFAULT_DIRECTORY_FILTERS,
  selectedLabId: null,
};

export function isLabSelectionDraftEmpty(draft: LabSelectionDraft): boolean {
  return (
    draft.activeTab === INITIAL_LAB_SELECTION_DRAFT.activeTab &&
    draft.search.trim().length === 0 &&
    areDirectoryFiltersEqual(draft, DEFAULT_DIRECTORY_FILTERS) &&
    draft.selectedLabId === INITIAL_LAB_SELECTION_DRAFT.selectedLabId
  );
}

export function parsePositiveLabParam(raw: string | undefined): number | null {
  if (!raw) {
    return null;
  }
  const parsed = Number(raw);
  return Number.isInteger(parsed) && parsed > 0 ? parsed : null;
}

export function extractFilterCoords(
  filters: DirectoryFilterValues,
): { readonly lat: number; readonly lng: number } | null {
  if (typeof filters.lat === 'number' && typeof filters.lng === 'number') {
    return { lat: filters.lat, lng: filters.lng };
  }
  return null;
}

export function shouldLoadAdvancedCatalog(
  filterOpen: boolean,
  activeTab: 'directory' | 'booking',
  compareModalOpen: boolean,
): boolean {
  return filterOpen || activeTab === 'booking' || compareModalOpen;
}

export function useServicesCatalogQueries(options?: { readonly includeAdvanced?: boolean }) {
  const includeAdvanced = options?.includeAdvanced ?? true;

  const processesQuery = useQuery({
    queryKey: filmLinkQueryKeys.catalogs.processes(),
    queryFn: filmLinkApi.fetchFilmProcesses,
    staleTime: CATALOG_STALE_TIME_MS,
  });

  const formatsQuery = useQuery({
    queryKey: filmLinkQueryKeys.catalogs.formats(),
    queryFn: filmLinkApi.fetchFilmFormats,
    enabled: includeAdvanced,
    staleTime: CATALOG_STALE_TIME_MS,
  });

  const serviceTypesQuery = useQuery({
    queryKey: filmLinkQueryKeys.catalogs.serviceTypes(),
    queryFn: filmLinkApi.fetchServiceTypes,
    enabled: includeAdvanced,
    staleTime: CATALOG_STALE_TIME_MS,
  });

  return { processesQuery, formatsQuery, serviceTypesQuery };
}

export function useServicesDirectoryQueries({
  appliedFilters,
  activeLabId,
}: {
  readonly appliedFilters: DirectoryFilterValues;
  readonly activeLabId: number | null;
}) {
  const labSearchParams = buildPublicLabSearchParams({
    ...appliedFilters,
    size: SERVICES_LABS_PAGE_SIZE,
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

  return { labsQuery, labDetailQuery };
}
