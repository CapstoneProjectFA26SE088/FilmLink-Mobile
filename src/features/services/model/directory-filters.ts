import type { PublicFilmLabSearchParams, PublicFilmLabSummaryResponse } from '@/shared/api';
import type { FilmFormat, FilmLab, FilmProcess } from '@/shared/domain';

export type CompareFilterContext = {
  readonly serviceTypeId: number | 'ALL';
  readonly processId: number | 'ALL';
  readonly formatId: number | 'ALL';
};

export type DirectoryFilterValues = CompareFilterContext & {
  readonly sort: 'default' | 'price' | 'distance';
  readonly lat?: number | null;
  readonly lng?: number | null;
  readonly radiusKm?: number | null;
};

export const DEFAULT_DIRECTORY_FILTERS: DirectoryFilterValues = {
  serviceTypeId: 'ALL',
  processId: 'ALL',
  formatId: 'ALL',
  sort: 'default',
};

export function countActiveDirectoryFilters(filters: DirectoryFilterValues): number {
  let count = 0;
  if (filters.serviceTypeId !== 'ALL') {
    count += 1;
  }
  if (filters.processId !== 'ALL') {
    count += 1;
  }
  if (filters.formatId !== 'ALL') {
    count += 1;
  }
  if (filters.sort !== 'default') {
    count += 1;
  }
  if (typeof filters.lat === 'number' && typeof filters.lng === 'number') {
    count += 1;
  }
  return count;
}

export function areDirectoryFiltersEqual(
  a: DirectoryFilterValues,
  b: DirectoryFilterValues,
): boolean {
  return (
    a.serviceTypeId === b.serviceTypeId &&
    a.processId === b.processId &&
    a.formatId === b.formatId &&
    a.sort === b.sort &&
    (a.lat ?? null) === (b.lat ?? null) &&
    (a.lng ?? null) === (b.lng ?? null) &&
    (a.radiusKm ?? null) === (b.radiusKm ?? null)
  );
}

export type LabFilterCriteria = {
  readonly search: string;
  readonly process: FilmProcess | 'ALL';
  readonly format: FilmFormat | 'ALL';
};

export type PublicLabSearchInput = {
  readonly processId?: number | 'ALL';
  readonly formatId?: number | 'ALL';
  readonly serviceTypeId?: number | 'ALL';
  readonly sort?: 'default' | 'price' | 'distance';
  readonly lat?: number | null;
  readonly lng?: number | null;
  readonly radiusKm?: number | null;
  readonly size?: number;
};

export function filterLabs(
  labs: readonly FilmLab[],
  filters: LabFilterCriteria,
): readonly FilmLab[] {
  const query = filters.search.trim().toLowerCase();
  return labs.filter((lab) => {
    const matchesQuery =
      !query || lab.name.toLowerCase().includes(query) || lab.city.toLowerCase().includes(query);
    const matchesProcess =
      filters.process === 'ALL' || lab.supportedProcesses.includes(filters.process);
    const matchesFormat = filters.format === 'ALL' || lab.supportedFormats.includes(filters.format);
    return matchesQuery && matchesProcess && matchesFormat;
  });
}

export function filterPublicLabSummaries(
  labs: readonly PublicFilmLabSummaryResponse[],
  search: string,
): readonly PublicFilmLabSummaryResponse[] {
  const query = search.trim().toLowerCase();
  if (!query) {
    return labs;
  }
  return labs.filter(
    (lab) =>
      lab.labName.toLowerCase().includes(query) ||
      lab.district.toLowerCase().includes(query) ||
      lab.province.toLowerCase().includes(query),
  );
}

function resolveValidCoords(
  lat: number | null | undefined,
  lng: number | null | undefined,
): { readonly lat: number; readonly lng: number } | null {
  if (
    typeof lat === 'number' &&
    Number.isFinite(lat) &&
    typeof lng === 'number' &&
    Number.isFinite(lng)
  ) {
    return { lat, lng };
  }
  return null;
}

function resolveLabSort(
  sort: PublicLabSearchInput['sort'],
  hasCoords: boolean,
): 'price' | 'distance' | undefined {
  if (sort === 'distance' && hasCoords) {
    return 'distance';
  }
  return sort === 'price' ? 'price' : undefined;
}

function resolveRadiusKm(
  radiusKm: number | null | undefined,
  hasCoords: boolean,
): number | undefined {
  if (!hasCoords || typeof radiusKm !== 'number' || radiusKm < 1 || radiusKm > 50) {
    return undefined;
  }
  return radiusKm;
}

export function buildPublicLabSearchParams({
  processId,
  formatId,
  serviceTypeId,
  sort,
  lat,
  lng,
  radiusKm,
  size,
}: PublicLabSearchInput): PublicFilmLabSearchParams {
  const coords = resolveValidCoords(lat, lng);
  const resolvedSort = resolveLabSort(sort, coords !== null);
  const resolvedRadius = resolveRadiusKm(radiusKm, coords !== null);
  return {
    ...(typeof processId === 'number' && processId > 0 ? { filmProcessId: processId } : {}),
    ...(typeof formatId === 'number' && formatId > 0 ? { filmFormatId: formatId } : {}),
    ...(typeof serviceTypeId === 'number' && serviceTypeId > 0 ? { serviceTypeId } : {}),
    ...(coords ?? {}),
    ...(resolvedRadius !== undefined ? { radiusKm: resolvedRadius } : {}),
    ...(resolvedSort ? { sort: resolvedSort } : {}),
    ...(size !== undefined ? { size } : {}),
  };
}
