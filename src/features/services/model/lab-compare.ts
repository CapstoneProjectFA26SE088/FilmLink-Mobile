import type {
  FilmLabComparisonItemResponse,
  FilmLabOfferResponse,
  FilmLabOpeningHour,
  PublicFilmLabResponse,
  PublicFilmLabSummaryResponse,
  PublicServicePackage,
} from '@/shared/api';
import { formatVnd } from '@/shared/lib';
import type { CompareFilterContext } from './directory-filters';
import { formatOpeningHoursSummary, mapServiceApiError } from './services';

export const MIN_COMPARE_LABS = 2;
export const MAX_COMPARE_LABS = 3;
export const MAX_COMPARE_FOOTER_LABEL_CHARS = 24;

export function buildCompareFooterLabel(labName: string): string {
  const prefix = 'Đặt lịch · ';
  const cleanName = labName.trim().replace(/\s+/g, ' ');
  const full = `${prefix}${cleanName || 'Lab'}`;
  if (full.length <= MAX_COMPARE_FOOTER_LABEL_CHARS) {
    return full;
  }
  return `${full.slice(0, MAX_COMPARE_FOOTER_LABEL_CHARS - 1).trimEnd()}…`;
}

export type CompareToggleResult = {
  readonly labs: readonly PublicFilmLabSummaryResponse[];
  readonly limitReached: boolean;
};

export type LabCompareInput = {
  readonly summary: PublicFilmLabSummaryResponse;
  readonly detail: PublicFilmLabResponse | null;
  readonly isLoading: boolean;
  readonly error: unknown;
};

export type ScanTotalRange = {
  readonly minTotalVnd: number;
  readonly maxTotalVnd: number;
};

export type LabComparisonColumn = {
  readonly labId: number;
  readonly summary: PublicFilmLabSummaryResponse;
  readonly detail: PublicFilmLabResponse | null;
  readonly isLoading: boolean;
  readonly errorMessage: string | null;
  readonly matchingPackagesCount: number;
  readonly featuredPackage: PublicServicePackage | null;
  readonly scanTotalRange: ScanTotalRange | null;
  readonly openWeekend: boolean | null;
  readonly openingSummary: string;
  readonly isCheapest: boolean;
  readonly isFastest: boolean;
};

export type LabComparisonResult = {
  readonly columns: readonly LabComparisonColumn[];
  readonly specsAligned: boolean;
};

type TupleStat = {
  readonly count: number;
  readonly totalPriceVnd: number;
};

export function toggleCompareLab(
  currentLabs: readonly PublicFilmLabSummaryResponse[],
  lab: PublicFilmLabSummaryResponse,
): CompareToggleResult {
  if (currentLabs.some((item) => item.id === lab.id)) {
    return {
      labs: currentLabs.filter((item) => item.id !== lab.id),
      limitReached: false,
    };
  }
  if (currentLabs.length >= MAX_COMPARE_LABS) {
    return {
      labs: currentLabs,
      limitReached: true,
    };
  }
  return {
    labs: [...currentLabs, lab],
    limitReached: false,
  };
}

function sortMatchedPackages(packages: readonly PublicServicePackage[]): PublicServicePackage[] {
  return [...packages].sort((a, b) => {
    if (a.priceVnd !== b.priceVnd) {
      return a.priceVnd - b.priceVnd;
    }
    if (a.turnaroundDays !== b.turnaroundDays) {
      return a.turnaroundDays - b.turnaroundDays;
    }
    return a.id - b.id;
  });
}

export function filterMatchingPackages(
  packages: readonly PublicServicePackage[],
  context: CompareFilterContext,
): readonly PublicServicePackage[] {
  const filtered = packages.filter((pkg) => {
    const matchesType =
      context.serviceTypeId === 'ALL' || pkg.serviceType.id === context.serviceTypeId;
    const matchesProcess = context.processId === 'ALL' || pkg.filmProcess.id === context.processId;
    const matchesFormat = context.formatId === 'ALL' || pkg.filmFormat.id === context.formatId;
    return matchesType && matchesProcess && matchesFormat;
  });
  return sortMatchedPackages(filtered);
}

function tupleKeyOf(pkg: PublicServicePackage): string {
  return `${pkg.serviceType.id}:${pkg.filmProcess.id}:${pkg.filmFormat.id}`;
}

function collectLabLowestTuplePrices(
  packages: readonly PublicServicePackage[],
  context: CompareFilterContext,
): ReadonlyMap<string, number> {
  const lowestByTuple = new Map<string, number>();
  for (const pkg of filterMatchingPackages(packages, context)) {
    const key = tupleKeyOf(pkg);
    if (!lowestByTuple.has(key)) {
      lowestByTuple.set(key, pkg.priceVnd);
    }
  }
  return lowestByTuple;
}

function findSharedPreferredTuple(
  inputs: readonly LabCompareInput[],
  context: CompareFilterContext,
): string | null {
  const loadedDetails = inputs
    .map((item) => item.detail)
    .filter((detail): detail is PublicFilmLabResponse => detail !== null);
  if (loadedDetails.length < MIN_COMPARE_LABS) {
    return null;
  }

  const tupleStats = new Map<string, TupleStat>();
  for (const detail of loadedDetails) {
    for (const [key, priceVnd] of collectLabLowestTuplePrices(detail.packages, context)) {
      const prev = tupleStats.get(key) ?? { count: 0, totalPriceVnd: 0 };
      tupleStats.set(key, { count: prev.count + 1, totalPriceVnd: prev.totalPriceVnd + priceVnd });
    }
  }

  let bestKey: string | null = null;
  let bestCount = 1;
  let bestAverage = Number.POSITIVE_INFINITY;
  for (const [key, stat] of tupleStats.entries()) {
    const average = stat.totalPriceVnd / stat.count;
    const isBetter =
      stat.count >= MIN_COMPARE_LABS &&
      (stat.count > bestCount || (stat.count === bestCount && average < bestAverage));
    if (isBetter) {
      bestKey = key;
      bestCount = stat.count;
      bestAverage = average;
    }
  }
  return bestKey;
}

export function computeScanTotalRange(pkg: PublicServicePackage): ScanTotalRange | null {
  if (pkg.scanOptions.length === 0) {
    return null;
  }
  const addonPrices = pkg.scanOptions.map((opt) => opt.priceVnd);
  return {
    minTotalVnd: pkg.priceVnd + Math.min(...addonPrices),
    maxTotalVnd: pkg.priceVnd + Math.max(...addonPrices),
  };
}

export function isLabOpenOnWeekend(hours: readonly FilmLabOpeningHour[]): boolean | null {
  if (hours.length === 0) {
    return null;
  }
  return hours.some((hour) => (hour.dayOfWeek === 6 || hour.dayOfWeek === 7) && !hour.closed);
}

export function formatScanOptionsSummary(pkg: PublicServicePackage): string {
  if (pkg.scanOptions.length === 0) {
    return 'Chỉ tráng (Mặc định gói)';
  }
  const preview = pkg.scanOptions
    .slice(0, 2)
    .map(
      (opt) =>
        `${opt.resolutionLabel} (${opt.priceVnd === 0 ? 'Miễn phí' : formatVnd(opt.priceVnd)})`,
    )
    .join(', ');
  const extraCount = pkg.scanOptions.length - 2;
  return extraCount > 0 ? `${preview} (+${extraCount} mức)` : preview;
}

export function formatPushPullLabel(pkg: PublicServicePackage): string {
  if (!pkg.pushPullAvailable) {
    return 'Không hỗ trợ';
  }
  const surcharge = pkg.pushPullSurchargePerStopVnd ?? 0;
  return surcharge === 0 ? 'Có (Miễn phí)' : `+${formatVnd(surcharge)} / stop`;
}

export function arePackagesAlignedOnSameSpec(
  packages: readonly (PublicServicePackage | null)[],
): boolean {
  const present = packages.filter((pkg): pkg is PublicServicePackage => pkg !== null);
  if (present.length < MIN_COMPARE_LABS) {
    return true;
  }
  const anchorKey = present[0] ? tupleKeyOf(present[0]) : '';
  return present.every((pkg) => tupleKeyOf(pkg) === anchorKey);
}

function buildBaseColumn(
  input: LabCompareInput,
  context: CompareFilterContext,
  sharedTuple: string | null,
): Omit<LabComparisonColumn, 'isCheapest' | 'isFastest'> {
  const matched = input.detail ? filterMatchingPackages(input.detail.packages, context) : [];
  const alignedPkg = sharedTuple ? matched.find((pkg) => tupleKeyOf(pkg) === sharedTuple) : null;
  const featuredPackage = alignedPkg ?? matched[0] ?? null;

  return {
    labId: input.summary.id,
    summary: input.summary,
    detail: input.detail,
    isLoading: input.isLoading,
    errorMessage: input.error ? mapServiceApiError(input.error) : null,
    matchingPackagesCount: matched.length,
    featuredPackage,
    scanTotalRange: featuredPackage ? computeScanTotalRange(featuredPackage) : null,
    openWeekend: input.detail ? isLabOpenOnWeekend(input.detail.openingHours) : null,
    openingSummary: input.detail ? formatOpeningHoursSummary(input.detail.openingHours) : '',
  };
}

export function buildLabComparisonResult(
  inputs: readonly LabCompareInput[],
  context: CompareFilterContext,
): LabComparisonResult {
  const sharedTuple = findSharedPreferredTuple(inputs, context);
  const rawColumns = inputs.map((input) => buildBaseColumn(input, context, sharedTuple));
  const comparable = rawColumns
    .map((col) => col.featuredPackage)
    .filter((pkg): pkg is PublicServicePackage => pkg !== null);
  const specsAligned = arePackagesAlignedOnSameSpec(comparable);
  const canRank = specsAligned && comparable.length >= MIN_COMPARE_LABS;

  const minPrice = canRank ? Math.min(...comparable.map((pkg) => pkg.priceVnd)) : 0;
  const maxPrice = canRank ? Math.max(...comparable.map((pkg) => pkg.priceVnd)) : 0;
  const minDays = canRank ? Math.min(...comparable.map((pkg) => pkg.turnaroundDays)) : 0;
  const maxDays = canRank ? Math.max(...comparable.map((pkg) => pkg.turnaroundDays)) : 0;

  const columns: readonly LabComparisonColumn[] = rawColumns.map((col) => ({
    ...col,
    isCheapest: canRank && minPrice < maxPrice && col.featuredPackage?.priceVnd === minPrice,
    isFastest: canRank && minDays < maxDays && col.featuredPackage?.turnaroundDays === minDays,
  }));

  return { columns, specsAligned };
}

export function formatCompareOnTimeRate(rate: number | null): string {
  if (typeof rate !== 'number' || !Number.isFinite(rate)) {
    return 'Chưa đủ dữ liệu (< 3 đơn)';
  }
  return `${Math.min(100, Math.max(0, Math.round(rate * 100)))}%`;
}

export function formatCompareRating(averageRating: number | null, reviewCount: number): string {
  if (typeof averageRating !== 'number' || !Number.isFinite(averageRating) || reviewCount <= 0) {
    return 'Chưa có đánh giá';
  }
  return `${averageRating.toFixed(1)}/5 (${reviewCount})`;
}

export function formatStandardTurnaroundRange(
  minDays: number | null,
  maxDays: number | null,
): string {
  if (typeof minDays !== 'number' || typeof maxDays !== 'number') {
    return '—';
  }
  return minDays === maxDays ? `${minDays} ngày` : `${minDays}–${maxDays} ngày`;
}

export function formatCompareExpressLabel(
  item: Pick<
    FilmLabComparisonItemResponse,
    'expressAvailable' | 'expressCommitmentWorkingDays' | 'expressSurchargePercent'
  >,
): string {
  if (!item.expressAvailable) {
    return 'Không hỗ trợ Express';
  }
  const surcharge = item.expressSurchargePercent ?? 0;
  const days = item.expressCommitmentWorkingDays;
  const parts = ['Có Express'];
  if (typeof days === 'number' && days > 0) {
    parts.push(`${days} ngày làm việc`);
  }
  if (surcharge > 0) {
    parts.push(`+${surcharge}%`);
  }
  return parts.join(' · ');
}

export function formatCompareOffersSummary(offers: readonly FilmLabOfferResponse[]): string {
  if (offers.length === 0) {
    return 'Chưa có gói đang bán';
  }
  return offers
    .slice(0, 4)
    .map(
      (offer) =>
        `${offer.filmFormat.displayName} ${offer.filmProcess.displayName}: ${formatVnd(offer.minPriceVnd)} (${offer.minTurnaroundDays}d)`,
    )
    .join('\n');
}
