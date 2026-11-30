import type { PublicFilmLabSearchParams, PublicFilmLabSummaryResponse } from '@/shared/api';
import type { FilmFormat, FilmLab, FilmProcess } from '@/shared/domain';

export type CompareFilterContext = {
  readonly serviceTypeId: number | 'ALL';
  readonly processId: number | 'ALL';
  readonly formatId: number | 'ALL';
};

export type DirectoryFilterValues = CompareFilterContext & {
  readonly sort: 'default' | 'price';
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
    a.sort === b.sort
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
  readonly sort?: 'default' | 'price';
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

export function buildPublicLabSearchParams({
  processId,
  formatId,
  serviceTypeId,
  sort,
  size,
}: PublicLabSearchInput): PublicFilmLabSearchParams {
  return {
    ...(typeof processId === 'number' && processId > 0 ? { filmProcessId: processId } : {}),
    ...(typeof formatId === 'number' && formatId > 0 ? { filmFormatId: formatId } : {}),
    ...(typeof serviceTypeId === 'number' && serviceTypeId > 0 ? { serviceTypeId } : {}),
    ...(sort === 'price' ? { sort: 'price' } : {}),
    ...(size !== undefined ? { size } : {}),
  };
}
