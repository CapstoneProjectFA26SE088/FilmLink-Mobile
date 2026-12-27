import type { PublicFilmLabSearchParams, PublicFilmLabSummaryResponse } from '@/shared/api';
import type { FilmFormat, FilmLab, FilmProcess } from '@/shared/domain';
import { calculateDistanceKm } from '@/shared/lib';
import {
  findVietnamProvinceByCode,
  matchesVietnamProvince,
  resolveVietnamProvinceFromText,
  type VietnamProvince,
} from './vietnam-provinces';

export type CompareFilterContext = {
  readonly serviceTypeId: number | 'ALL';
  readonly processId: number | 'ALL';
  readonly formatId: number | 'ALL';
};

export type DirectoryFilterValues = CompareFilterContext & {
  readonly sort: 'default' | 'price' | 'distance';
  readonly provinceCode?: string | null;
  readonly lat?: number | null;
  readonly lng?: number | null;
  readonly radiusKm?: number | null;
};

export type DirectoryDistanceMode = 'gps' | 'estimated' | 'none';

export type ResolvedDirectoryLabsResult = {
  readonly labs: readonly PublicFilmLabSummaryResponse[];
  readonly isProvinceFallback: boolean;
  readonly selectedProvince: VietnamProvince | null;
  readonly distanceMode: DirectoryDistanceMode;
  readonly estimatedDistanceByLabId: ReadonlyMap<number, number>;
};

export const DEFAULT_DIRECTORY_FILTERS: DirectoryFilterValues = {
  serviceTypeId: 'ALL',
  processId: 'ALL',
  formatId: 'ALL',
  sort: 'default',
  provinceCode: null,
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
  if (filters.provinceCode) {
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
    (a.provinceCode ?? null) === (b.provinceCode ?? null) &&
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
  readonly provinceCode?: string | null;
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
  hasUserCoords: boolean,
): 'price' | 'distance' | undefined {
  if (sort === 'distance' && hasUserCoords) {
    return 'distance';
  }
  return sort === 'price' ? 'price' : undefined;
}

function resolveRadiusKm(
  radiusKm: number | null | undefined,
  hasUserCoords: boolean,
  hasProvince: boolean,
): number | undefined {
  if (
    hasProvince ||
    !hasUserCoords ||
    typeof radiusKm !== 'number' ||
    radiusKm < 1 ||
    radiusKm > 50
  ) {
    return undefined;
  }
  return radiusKm;
}

export function buildPublicLabSearchParams({
  processId,
  formatId,
  serviceTypeId,
  sort,
  provinceCode,
  lat,
  lng,
  radiusKm,
  size,
}: PublicLabSearchInput): PublicFilmLabSearchParams {
  const userCoords = resolveValidCoords(lat, lng);
  const selectedProvince = findVietnamProvinceByCode(provinceCode);
  const effectiveCoords = userCoords ?? selectedProvince?.center ?? null;
  const resolvedSort = resolveLabSort(sort, userCoords !== null);
  const resolvedRadius = resolveRadiusKm(radiusKm, userCoords !== null, selectedProvince !== null);
  return {
    ...(typeof processId === 'number' && processId > 0 ? { filmProcessId: processId } : {}),
    ...(typeof formatId === 'number' && formatId > 0 ? { filmFormatId: formatId } : {}),
    ...(typeof serviceTypeId === 'number' && serviceTypeId > 0 ? { serviceTypeId } : {}),
    ...(effectiveCoords ?? {}),
    ...(resolvedRadius !== undefined ? { radiusKm: resolvedRadius } : {}),
    ...(resolvedSort ? { sort: resolvedSort } : {}),
    ...(size !== undefined ? { size } : {}),
  };
}

function buildEstimatedDistances(
  labs: readonly PublicFilmLabSummaryResponse[],
  selectedProvince: VietnamProvince,
  hasUserGps: boolean,
): ReadonlyMap<number, number> {
  const distances = new Map<number, number>();
  const origin = {
    latitude: selectedProvince.center.lat,
    longitude: selectedProvince.center.lng,
  };
  for (const lab of labs) {
    if (!hasUserGps && typeof lab.distanceKm === 'number' && Number.isFinite(lab.distanceKm)) {
      distances.set(lab.id, lab.distanceKm);
      continue;
    }
    const labProvince = resolveVietnamProvinceFromText(lab.province);
    if (labProvince) {
      distances.set(
        lab.id,
        calculateDistanceKm(origin, {
          latitude: labProvince.center.lat,
          longitude: labProvince.center.lng,
        }),
      );
    }
  }
  return distances;
}

export function resolveDirectoryLabs(
  labs: readonly PublicFilmLabSummaryResponse[],
  search: string,
  filters: DirectoryFilterValues,
): ResolvedDirectoryLabsResult {
  const hasUserGps = resolveValidCoords(filters.lat, filters.lng) !== null;
  const selectedProvince = findVietnamProvinceByCode(filters.provinceCode);
  const emptyDistances = new Map<number, number>();

  if (!selectedProvince) {
    return {
      labs: filterPublicLabSummaries(labs, search),
      isProvinceFallback: false,
      selectedProvince: null,
      distanceMode: hasUserGps ? 'gps' : 'none',
      estimatedDistanceByLabId: emptyDistances,
    };
  }

  const inProvince = labs.filter((lab) =>
    matchesVietnamProvince(lab.province, selectedProvince.code),
  );
  if (inProvince.length > 0) {
    return {
      labs: filterPublicLabSummaries(inProvince, search),
      isProvinceFallback: false,
      selectedProvince,
      distanceMode: hasUserGps ? 'gps' : 'none',
      estimatedDistanceByLabId: emptyDistances,
    };
  }

  if (labs.length === 0) {
    return {
      labs: [],
      isProvinceFallback: false,
      selectedProvince,
      distanceMode: 'none',
      estimatedDistanceByLabId: emptyDistances,
    };
  }

  const estimatedDistanceByLabId = buildEstimatedDistances(labs, selectedProvince, hasUserGps);
  const sortedFallback = labs
    .map((lab, index) => ({ lab, index }))
    .sort((a, b) => {
      const distA = estimatedDistanceByLabId.get(a.lab.id);
      const distB = estimatedDistanceByLabId.get(b.lab.id);
      if (distA !== undefined && distB !== undefined) {
        return distA !== distB ? distA - distB : a.index - b.index;
      }
      if (distA !== undefined) {
        return -1;
      }
      if (distB !== undefined) {
        return 1;
      }
      return a.index - b.index;
    })
    .map((entry) => entry.lab);

  return {
    labs: filterPublicLabSummaries(sortedFallback, search),
    isProvinceFallback: true,
    selectedProvince,
    distanceMode: 'estimated',
    estimatedDistanceByLabId,
  };
}
