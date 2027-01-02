import {
  type ConsignmentExpiryChoiceRequest,
  type ConsignmentItemOverviewResponse,
  type ConsignmentListingListParams,
  type ConsignmentListingSummaryResponse,
  fetchSellerConsignmentItems,
  MAX_CONSIGNMENT_RETURN_PHOTOS,
  MIN_CONSIGNMENT_RETURN_PHOTOS,
} from '@/shared/api';
import {
  ConditionCheckCode,
  ConditionCheckResult,
  ConditionConclusion,
  ConditionGrade,
  ConsignmentBookingStatus,
  ConsignmentClosingReason,
  ConsignmentExpiryChoice,
  ConsignmentItemStatus,
  ConsignmentItemType,
  ConsignmentListingStatus,
  ConsignmentSaleStatus,
  ErrorCode,
  PriceOfferParty,
  PriceOfferPurpose,
  PriceOfferStatus,
} from '@/shared/domain';
import {
  getErrorMessage,
  hasErrorCode,
  isNetworkError,
  normalizeProblemDetail,
  VIETNAM_TIMEZONE,
} from '@/shared/lib';
import type { BadgeTone } from '@/shared/ui';

export type BookingDateOption = {
  readonly value: string;
  readonly label: string;
};

export const CONSIGNMENT_ITEM_TYPE_OPTIONS: readonly {
  readonly value: ConsignmentItemType;
  readonly label: string;
}[] = [
  { value: ConsignmentItemType.CAMERA_BODY, label: 'Thân máy' },
  { value: ConsignmentItemType.LENS, label: 'Ống kính' },
  { value: ConsignmentItemType.FILM, label: 'Phim cuộn' },
  { value: ConsignmentItemType.ACCESSORY, label: 'Phụ kiện' },
];

export const CONSIGNMENT_CATALOG_TYPE_FILTERS: readonly {
  readonly value: ConsignmentItemType | 'ALL';
  readonly label: string;
}[] = [{ value: 'ALL', label: 'Tất cả' }, ...CONSIGNMENT_ITEM_TYPE_OPTIONS];

export const CONSIGNMENT_GRADE_FILTERS: readonly {
  readonly value: ConditionGrade | 'ALL';
  readonly label: string;
}[] = [
  { value: 'ALL', label: 'Mọi hạng' },
  { value: ConditionGrade.A, label: 'Hạng A' },
  { value: ConditionGrade.B, label: 'Hạng B' },
  { value: ConditionGrade.C, label: 'Hạng C' },
  { value: ConditionGrade.D, label: 'Hạng D' },
];

export type ConsignmentPriceRangeFilter = 'ALL' | 'UNDER_2M' | 'BETWEEN_2M_5M' | 'OVER_5M';

export const CONSIGNMENT_PRICE_RANGE_FILTERS: readonly {
  readonly value: ConsignmentPriceRangeFilter;
  readonly label: string;
}[] = [
  { value: 'ALL', label: 'Mọi mức giá' },
  { value: 'UNDER_2M', label: 'Dưới 2tr' },
  { value: 'BETWEEN_2M_5M', label: '2tr – 5tr' },
  { value: 'OVER_5M', label: 'Trên 5tr' },
];

export type ConsignmentSortOption = 'newest' | 'price';

export const CONSIGNMENT_SORT_OPTIONS: readonly {
  readonly value: ConsignmentSortOption;
  readonly label: string;
}[] = [
  { value: 'newest', label: 'Mới đăng' },
  { value: 'price', label: 'Giá thấp trước' },
];

export type MarketplaceFilterValues = {
  readonly itemType: ConsignmentItemType | 'ALL';
  readonly grade: ConditionGrade | 'ALL';
  readonly priceRange: ConsignmentPriceRangeFilter;
  readonly labId: string;
  readonly sort: ConsignmentSortOption;
};

export const DEFAULT_MARKETPLACE_FILTERS: MarketplaceFilterValues = {
  itemType: 'ALL',
  grade: 'ALL',
  priceRange: 'ALL',
  labId: 'ALL',
  sort: 'newest',
};

export function countActiveMarketplaceFilters(filters: MarketplaceFilterValues): number {
  let count = 0;
  if (filters.itemType !== 'ALL') {
    count += 1;
  }
  if (filters.grade !== 'ALL') {
    count += 1;
  }
  if (filters.priceRange !== 'ALL') {
    count += 1;
  }
  if (filters.labId !== 'ALL') {
    count += 1;
  }
  if (filters.sort !== 'newest') {
    count += 1;
  }
  return count;
}

export function areMarketplaceFiltersEqual(
  a: MarketplaceFilterValues,
  b: MarketplaceFilterValues,
): boolean {
  return (
    a.itemType === b.itemType &&
    a.grade === b.grade &&
    a.priceRange === b.priceRange &&
    a.labId === b.labId &&
    a.sort === b.sort
  );
}

export type ConsignmentMineSectionFilter =
  | 'all'
  | 'offers'
  | 'bookings'
  | 'items'
  | 'sales'
  | 'purchases';

export const CONSIGNMENT_MINE_SECTION_FILTERS: readonly {
  readonly value: ConsignmentMineSectionFilter;
  readonly label: string;
}[] = [
  { value: 'all', label: 'Tất cả' },
  { value: 'offers', label: 'Duyệt giá' },
  { value: 'bookings', label: 'Lịch hẹn' },
  { value: 'items', label: 'Thiết bị' },
  { value: 'sales', label: 'Doanh số & Chi trả' },
  { value: 'purchases', label: 'Đơn mua' },
];

export type ConsignmentLifecycleGroup = 'ALL' | 'NEGOTIATION' | 'SELLING' | 'CLOSED';

export const CONSIGNMENT_LIFECYCLE_GROUPS: readonly {
  readonly value: ConsignmentLifecycleGroup;
  readonly label: string;
  readonly statuses: readonly ConsignmentItemStatus[];
}[] = [
  { value: 'ALL', label: 'Tất cả', statuses: [] },
  {
    value: 'NEGOTIATION',
    label: 'Đang kiểm định & thương lượng',
    statuses: [
      ConsignmentItemStatus.AWAITING_DROP_OFF,
      ConsignmentItemStatus.AWAITING_INSPECTION,
      ConsignmentItemStatus.AWAITING_SELLER_CONFIRMATION,
      ConsignmentItemStatus.NEGOTIATING,
    ],
  },
  {
    value: 'SELLING',
    label: 'Đang mở bán',
    statuses: [ConsignmentItemStatus.READY_TO_LIST, ConsignmentItemStatus.LISTED],
  },
  {
    value: 'CLOSED',
    label: 'Đã bán & đã đóng',
    statuses: [
      ConsignmentItemStatus.SOLD,
      ConsignmentItemStatus.AWAITING_COLLECTION,
      ConsignmentItemStatus.COLLECTED,
      ConsignmentItemStatus.CANCELLED,
      ConsignmentItemStatus.LOST_OR_DAMAGED,
    ],
  },
];

export type OfferDeadlineState = {
  readonly expired: boolean;
  readonly urgent: boolean;
  readonly remainingLabel: string;
};

export const CONSIGNMENT_BOOKING_STATUS_FILTERS: readonly {
  readonly value: ConsignmentBookingStatus | 'ALL';
  readonly label: string;
}[] = [
  { value: 'ALL', label: 'Tất cả' },
  { value: ConsignmentBookingStatus.BOOKED, label: 'Đã đặt lịch' },
  { value: ConsignmentBookingStatus.CHECKED_IN, label: 'Đã nhận máy tại Lab' },
  { value: ConsignmentBookingStatus.CANCELLED, label: 'Đã hủy' },
  { value: ConsignmentBookingStatus.MISSED, label: 'Trễ hẹn' },
];

export const CONSIGNMENT_ITEM_STATUS_FILTERS: readonly {
  readonly value: ConsignmentItemStatus | 'ALL';
  readonly label: string;
}[] = [
  { value: 'ALL', label: 'Tất cả' },
  { value: ConsignmentItemStatus.AWAITING_DROP_OFF, label: 'Chờ mang tới Lab' },
  { value: ConsignmentItemStatus.AWAITING_INSPECTION, label: 'Đang kiểm định' },
  { value: ConsignmentItemStatus.AWAITING_SELLER_CONFIRMATION, label: 'Chờ bạn chốt giá' },
  { value: ConsignmentItemStatus.NEGOTIATING, label: 'Đang thương lượng giá' },
  { value: ConsignmentItemStatus.READY_TO_LIST, label: 'Sẵn sàng đăng bán' },
  { value: ConsignmentItemStatus.LISTED, label: 'Đang mở bán' },
  { value: ConsignmentItemStatus.SOLD, label: 'Đã bán' },
  { value: ConsignmentItemStatus.AWAITING_COLLECTION, label: 'Chờ nhận lại thiết bị' },
  { value: ConsignmentItemStatus.COLLECTED, label: 'Đã nhận lại thiết bị' },
  { value: ConsignmentItemStatus.CANCELLED, label: 'Đã hủy' },
  { value: ConsignmentItemStatus.LOST_OR_DAMAGED, label: 'Thất lạc / hư hỏng' },
];

export type EstimatedOfferSplit = {
  readonly consignmentFeeRate: number;
  readonly consignmentFeeVnd: number;
  readonly commissionRate: number;
  readonly commissionVnd: number;
  readonly sellerPayoutVnd: number;
};

const ITEM_TYPE_LABELS: Readonly<Record<ConsignmentItemType, string>> = {
  [ConsignmentItemType.CAMERA_BODY]: 'Thân máy',
  [ConsignmentItemType.LENS]: 'Ống kính',
  [ConsignmentItemType.FILM]: 'Phim cuộn',
  [ConsignmentItemType.ACCESSORY]: 'Phụ kiện',
};

const GRADE_LABELS: Readonly<Record<ConditionGrade, string>> = {
  [ConditionGrade.A]: 'Hạng A (Rất đẹp)',
  [ConditionGrade.B]: 'Hạng B (Tốt)',
  [ConditionGrade.C]: 'Hạng C (Khá)',
  [ConditionGrade.D]: 'Hạng D (Cũ)',
};

const CONCLUSION_LABELS: Readonly<Record<ConditionConclusion, string>> = {
  [ConditionConclusion.ACCEPTED]: 'Đạt kiểm định Lab',
  [ConditionConclusion.DECLINED]: 'Không đạt kiểm định',
};

const CHECK_CODE_LABELS: Readonly<Record<ConditionCheckCode, string>> = {
  [ConditionCheckCode.SHUTTER]: 'Tốc độ màn trập',
  [ConditionCheckCode.LIGHT_METERING]: 'Đo sáng',
  [ConditionCheckCode.MIRROR]: 'Gương lật',
  [ConditionCheckCode.BATTERY_COMPARTMENT]: 'Khoang pin',
  [ConditionCheckCode.LIGHT_SEALS]: 'Gioăng chắn sáng',
  [ConditionCheckCode.FRAME_COUNTER]: 'Bộ đếm kiểu',
  [ConditionCheckCode.FUNGUS]: 'Nấm rễ tre',
  [ConditionCheckCode.SCRATCHES]: 'Trầy xước kính',
  [ConditionCheckCode.HAZE]: 'Mù thấu kính',
  [ConditionCheckCode.APERTURE]: 'Vòng khẩu độ',
  [ConditionCheckCode.FOCUS_RING]: 'Vòng lấy nét',
  [ConditionCheckCode.MOUNT]: 'Ngàm gắn',
  [ConditionCheckCode.EXPIRY_DATE]: 'Hạn sử dụng phim',
  [ConditionCheckCode.STORAGE_CONDITIONS]: 'Điều kiện bảo quản',
  [ConditionCheckCode.FACTORY_SEAL]: 'Tem niêm phong hãng',
  [ConditionCheckCode.COSMETIC_CONDITION]: 'Ngoại hình phụ kiện',
  [ConditionCheckCode.FUNCTIONALITY]: 'Chức năng hoạt động',
  [ConditionCheckCode.COMPATIBILITY_MOUNT]: 'Tương thích / Ngàm gắn',
};

const CHECK_RESULT_LABELS: Readonly<Record<ConditionCheckResult, string>> = {
  [ConditionCheckResult.PASS]: 'Đạt',
  [ConditionCheckResult.DEFECTIVE]: 'Có lỗi',
  [ConditionCheckResult.NOT_CHECKABLE]: 'Không kiểm tra được',
};

const CHECK_RESULT_TONES: Readonly<Record<ConditionCheckResult, BadgeTone>> = {
  [ConditionCheckResult.PASS]: 'success',
  [ConditionCheckResult.DEFECTIVE]: 'danger',
  [ConditionCheckResult.NOT_CHECKABLE]: 'warning',
};

const BOOKING_STATUS_LABELS: Readonly<Record<ConsignmentBookingStatus, string>> = {
  [ConsignmentBookingStatus.BOOKED]: 'Đã đặt lịch',
  [ConsignmentBookingStatus.CHECKED_IN]: 'Đã nhận máy tại Lab',
  [ConsignmentBookingStatus.CANCELLED]: 'Đã hủy',
  [ConsignmentBookingStatus.MISSED]: 'Trễ hẹn',
};

const ITEM_STATUS_LABELS: Readonly<Record<ConsignmentItemStatus, string>> = {
  [ConsignmentItemStatus.AWAITING_DROP_OFF]: 'Chờ mang tới Lab',
  [ConsignmentItemStatus.AWAITING_INSPECTION]: 'Đang kiểm định',
  [ConsignmentItemStatus.AWAITING_SELLER_CONFIRMATION]: 'Chờ bạn chốt giá',
  [ConsignmentItemStatus.NEGOTIATING]: 'Đang thương lượng giá',
  [ConsignmentItemStatus.READY_TO_LIST]: 'Sẵn sàng đăng bán',
  [ConsignmentItemStatus.LISTED]: 'Đang mở bán',
  [ConsignmentItemStatus.SOLD]: 'Đã bán',
  [ConsignmentItemStatus.AWAITING_COLLECTION]: 'Chờ nhận lại thiết bị',
  [ConsignmentItemStatus.COLLECTED]: 'Đã nhận lại thiết bị',
  [ConsignmentItemStatus.CANCELLED]: 'Đã hủy',
  [ConsignmentItemStatus.LOST_OR_DAMAGED]: 'Thất lạc / hư hỏng',
};

const SALE_STATUS_LABELS: Readonly<Record<ConsignmentSaleStatus, string>> = {
  [ConsignmentSaleStatus.AWAITING_PAYMENT]: 'Chờ thanh toán',
  [ConsignmentSaleStatus.AWAITING_HANDOVER]: 'Chờ nhận tại Lab',
  [ConsignmentSaleStatus.IN_DELIVERY]: 'Đang giao hàng',
  [ConsignmentSaleStatus.COMPLETED]: 'Đã hoàn tất',
  [ConsignmentSaleStatus.CANCELLED]: 'Đã hủy',
  [ConsignmentSaleStatus.RETURNED]: 'Đã hoàn trả',
};

const PRICE_OFFER_STATUS_LABELS: Readonly<Record<PriceOfferStatus, string>> = {
  [PriceOfferStatus.PENDING]: 'Đang chờ phản hồi',
  [PriceOfferStatus.ACCEPTED]: 'Đã chấp nhận',
  [PriceOfferStatus.COUNTERED]: 'Đã phản đề xuất',
  [PriceOfferStatus.REJECTED]: 'Đã từ chối',
  [PriceOfferStatus.EXPIRED]: 'Đã hết hạn',
  [PriceOfferStatus.WITHDRAWN]: 'Đã thu hồi',
};

const PRICE_OFFER_PARTY_LABELS: Readonly<Record<PriceOfferParty, string>> = {
  [PriceOfferParty.LAB]: 'Film Lab',
  [PriceOfferParty.SELLER]: 'Người gửi',
};

const PRICE_OFFER_PURPOSE_LABELS: Readonly<Record<PriceOfferPurpose, string>> = {
  [PriceOfferPurpose.INITIAL]: 'Đề xuất ban đầu',
  [PriceOfferPurpose.PRICE_REDUCTION]: 'Giảm giá định kỳ',
  [PriceOfferPurpose.EXPIRY_REDUCTION]: 'Giảm giá trước hết hạn',
};

const CONSIGNMENT_LISTING_STATUS_LABELS: Readonly<Record<ConsignmentListingStatus, string>> = {
  [ConsignmentListingStatus.DRAFT]: 'Bản nháp',
  [ConsignmentListingStatus.ON_SALE]: 'Đang mở bán',
  [ConsignmentListingStatus.LOCKED]: 'Đang giữ chỗ thanh toán',
  [ConsignmentListingStatus.SOLD]: 'Đã bán',
  [ConsignmentListingStatus.HIDDEN]: 'Đang ẩn',
  [ConsignmentListingStatus.AWAITING_COLLECTION]: 'Chờ nhận lại',
  [ConsignmentListingStatus.REMOVED]: 'Đã gỡ',
};

const CONSIGNMENT_CLOSING_REASON_LABELS: Readonly<Record<ConsignmentClosingReason, string>> = {
  [ConsignmentClosingReason.DECLINED_AT_INSPECTION]: 'Không đạt kiểm định tại Lab',
  [ConsignmentClosingReason.GRADE_DISPUTED]: 'Chưa đồng thuận phân hạng',
  [ConsignmentClosingReason.NEGOTIATION_FAILED]: 'Thương lượng giá không thành',
  [ConsignmentClosingReason.WITHDRAWN_BY_SELLER]: 'Người gửi đã rút thiết bị',
  [ConsignmentClosingReason.EXPIRED_NO_RESPONSE]: 'Quá hạn phản hồi đề xuất giá',
  [ConsignmentClosingReason.TAKEN_BACK_AT_EXPIRY]: 'Đã nhận lại khi hết hạn ký gửi',
  [ConsignmentClosingReason.REMOVED_BY_MODERATOR]: 'Đã gỡ bởi quản trị viên',
  [ConsignmentClosingReason.BOOKING_MISSED]: 'Trễ hẹn mang thiết bị tới Lab',
  [ConsignmentClosingReason.RETURNED_BY_BUYER]: 'Người mua đã trả hàng',
  [ConsignmentClosingReason.LOST_OR_DAMAGED_AT_LAB]: 'Thất lạc / hư hỏng tại Lab',
};

const MS_PER_DAY = 24 * 60 * 60 * 1000;

function formatVnDateParts(date: Date): {
  readonly isoDate: string;
  readonly displayDayMonth: string;
} {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: VIETNAM_TIMEZONE,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(date);

  const year = parts.find((part) => part.type === 'year')?.value ?? '1970';
  const month = parts.find((part) => part.type === 'month')?.value ?? '01';
  const day = parts.find((part) => part.type === 'day')?.value ?? '01';
  return {
    isoDate: `${year}-${month}-${day}`,
    displayDayMonth: `${day}/${month}`,
  };
}

function formatVnTime(isoTimestamp: string): string {
  const parsed = new Date(isoTimestamp);
  if (Number.isNaN(parsed.getTime())) {
    return isoTimestamp;
  }
  return new Intl.DateTimeFormat('vi-VN', {
    timeZone: VIETNAM_TIMEZONE,
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  }).format(parsed);
}

export function filterPublicListings(
  listings: readonly ConsignmentListingSummaryResponse[],
  itemType: ConsignmentItemType | 'ALL',
  grade: ConditionGrade | 'ALL',
): readonly ConsignmentListingSummaryResponse[] {
  return listings.filter((listing) => {
    const matchesType = itemType === 'ALL' || listing.itemType === itemType;
    const matchesGrade = grade === 'ALL' || listing.overallGrade === grade;
    return matchesType && matchesGrade;
  });
}

export function filterConsignmentListingsByKeyword(
  listings: readonly ConsignmentListingSummaryResponse[],
  keyword: string,
): readonly ConsignmentListingSummaryResponse[] {
  const normalized = keyword.trim().toLowerCase();
  if (!normalized) {
    return listings;
  }
  return listings.filter((listing) => {
    const typeLabel = listing.itemType ? ITEM_TYPE_LABELS[listing.itemType].toLowerCase() : '';
    const labName = (listing.labName ?? '').toLowerCase();
    return (
      listing.title.toLowerCase().includes(normalized) ||
      labName.includes(normalized) ||
      typeLabel.includes(normalized)
    );
  });
}

export function computeEstimatedOfferSplit(
  priceVnd: number,
  feeRatePercent = 10,
  commissionRatePercent = 5,
): EstimatedOfferSplit {
  const safePrice = Number.isFinite(priceVnd) ? Math.max(0, Math.round(priceVnd)) : 0;
  const safeFeeRate = Number.isFinite(feeRatePercent) ? Math.max(0, feeRatePercent) : 0;
  const safeCommissionRate = Number.isFinite(commissionRatePercent)
    ? Math.max(0, commissionRatePercent)
    : 0;
  const consignmentFeeVnd = Math.round((safePrice * safeFeeRate) / 100);
  const commissionVnd = Math.round((safePrice * safeCommissionRate) / 100);
  const sellerPayoutVnd = Math.max(0, safePrice - consignmentFeeVnd - commissionVnd);
  return {
    consignmentFeeRate: safeFeeRate,
    consignmentFeeVnd,
    commissionRate: safeCommissionRate,
    commissionVnd,
    sellerPayoutVnd,
  };
}

export function resolvePriceRangeBounds(range: ConsignmentPriceRangeFilter): {
  readonly minPriceVnd?: number;
  readonly maxPriceVnd?: number;
} {
  switch (range) {
    case 'UNDER_2M':
      return { maxPriceVnd: 1_999_999 };
    case 'BETWEEN_2M_5M':
      return { minPriceVnd: 2_000_000, maxPriceVnd: 5_000_000 };
    case 'OVER_5M':
      return { minPriceVnd: 5_000_000 };
    default:
      return {};
  }
}

export function buildListingFilterParams({
  itemType,
  grade,
  priceRange,
  filmLabId,
  sort,
}: {
  readonly itemType: ConsignmentItemType | 'ALL';
  readonly grade: ConditionGrade | 'ALL';
  readonly priceRange: ConsignmentPriceRangeFilter;
  readonly filmLabId: number | 'ALL';
  readonly sort: ConsignmentSortOption;
}): Omit<ConsignmentListingListParams, 'page' | 'size'> {
  const { minPriceVnd, maxPriceVnd } = resolvePriceRangeBounds(priceRange);
  return {
    ...(itemType !== 'ALL' ? { itemType } : {}),
    ...(grade !== 'ALL' ? { grade } : {}),
    ...(filmLabId !== 'ALL' ? { filmLabId } : {}),
    ...(minPriceVnd !== undefined ? { minPriceVnd } : {}),
    ...(maxPriceVnd !== undefined ? { maxPriceVnd } : {}),
    ...(sort !== 'newest' ? { sort } : {}),
  };
}

export function buildUpcomingBookingDates(
  now: Date = new Date(),
  count: number = 7,
): readonly BookingDateOption[] {
  const safeCount = Math.max(1, Math.min(30, Math.trunc(count)));
  const options: BookingDateOption[] = [];
  const baseMs = now.getTime();

  for (let offset = 0; offset < safeCount; offset += 1) {
    const target = new Date(baseMs + offset * MS_PER_DAY);
    const { isoDate, displayDayMonth } = formatVnDateParts(target);
    options.push({
      value: isoDate,
      label: offset === 0 ? `Hôm nay (${displayDayMonth})` : displayDayMonth,
    });
  }

  return options;
}

export function formatConsignmentSlotRange(slotStartAt: string, slotEndAt: string): string {
  return `${formatVnTime(slotStartAt)} – ${formatVnTime(slotEndAt)}`;
}

export function getItemTypeLabel(itemType: ConsignmentItemType | null | undefined): string {
  return itemType ? ITEM_TYPE_LABELS[itemType] : 'Thiết bị analog';
}

export function getConditionGradeLabel(grade: ConditionGrade | null | undefined): string {
  return grade ? GRADE_LABELS[grade] : 'Chưa phân hạng';
}

export function getConditionConclusionLabel(conclusion: ConditionConclusion): string {
  return CONCLUSION_LABELS[conclusion];
}

export function getCheckCodeLabel(code: ConditionCheckCode): string {
  return CHECK_CODE_LABELS[code];
}

export function getCheckResultLabel(result: ConditionCheckResult): string {
  return CHECK_RESULT_LABELS[result];
}

export function getCheckResultTone(result: ConditionCheckResult): BadgeTone {
  return CHECK_RESULT_TONES[result];
}

export function getBookingStatusLabel(status: ConsignmentBookingStatus): string {
  return BOOKING_STATUS_LABELS[status];
}

export function getConsignmentItemStatusLabel(status: ConsignmentItemStatus): string {
  return ITEM_STATUS_LABELS[status];
}

export function getSaleStatusLabel(status: ConsignmentSaleStatus): string {
  return SALE_STATUS_LABELS[status];
}

export function getPriceOfferStatusLabel(status: PriceOfferStatus): string {
  return PRICE_OFFER_STATUS_LABELS[status];
}

export function getPriceOfferPartyLabel(party: PriceOfferParty): string {
  return PRICE_OFFER_PARTY_LABELS[party];
}

export function getPriceOfferPurposeLabel(purpose: PriceOfferPurpose): string {
  return PRICE_OFFER_PURPOSE_LABELS[purpose];
}

export function getConsignmentListingStatusLabel(status: ConsignmentListingStatus): string {
  return CONSIGNMENT_LISTING_STATUS_LABELS[status];
}

export function getConsignmentClosingReasonLabel(reason: ConsignmentClosingReason): string {
  return CONSIGNMENT_CLOSING_REASON_LABELS[reason];
}

export function getLifecycleGroupStatuses(
  group: ConsignmentLifecycleGroup,
): readonly ConsignmentItemStatus[] {
  return CONSIGNMENT_LIFECYCLE_GROUPS.find((entry) => entry.value === group)?.statuses ?? [];
}

export function getScopedItemStatusFilters(group: ConsignmentLifecycleGroup): readonly {
  readonly value: ConsignmentItemStatus | 'ALL';
  readonly label: string;
}[] {
  if (group === 'ALL') {
    return CONSIGNMENT_ITEM_STATUS_FILTERS;
  }
  const allowed = new Set(getLifecycleGroupStatuses(group));
  return CONSIGNMENT_ITEM_STATUS_FILTERS.filter(
    (entry) => entry.value === 'ALL' || allowed.has(entry.value),
  );
}

export function mergeConsignmentItemPages<
  T extends { readonly id: number; readonly pendingOffer?: { readonly id: number } | null },
>(pages: readonly (readonly T[] | { readonly content: readonly T[] })[]): readonly T[] {
  const byId = new Map<number, T>();
  for (const page of pages) {
    const items = 'content' in page ? page.content : page;
    for (const item of items) {
      byId.set(item.id, item);
    }
  }
  return Array.from(byId.values()).sort((a, b) => {
    const aHasOffer = a.pendingOffer != null ? 1 : 0;
    const bHasOffer = b.pendingOffer != null ? 1 : 0;
    if (aHasOffer !== bHasOffer) {
      return bHasOffer - aHasOffer;
    }
    return b.id - a.id;
  });
}

export async function fetchSellerItemsByStatuses(
  statuses: readonly ConsignmentItemStatus[],
  size = 50,
): Promise<readonly ConsignmentItemOverviewResponse[]> {
  if (statuses.length === 0) {
    return [];
  }
  const pages = await Promise.all(
    statuses.map((status) => fetchSellerConsignmentItems({ status, page: 0, size })),
  );
  return mergeConsignmentItemPages(pages);
}

export function getOfferDeadlineState(
  responseDueAt: string | null | undefined,
  nowMs: number = Date.now(),
): OfferDeadlineState {
  if (!responseDueAt) {
    return { expired: false, urgent: false, remainingLabel: 'Chưa rõ hạn phản hồi' };
  }
  const dueMs = new Date(responseDueAt).getTime();
  if (!Number.isFinite(dueMs)) {
    return { expired: false, urgent: false, remainingLabel: 'Chưa rõ hạn phản hồi' };
  }
  const diffMs = dueMs - nowMs;
  if (diffMs <= 0) {
    return { expired: true, urgent: false, remainingLabel: 'Đã quá hạn phản hồi' };
  }
  const totalMinutes = Math.max(1, Math.floor(diffMs / 60_000));
  const totalHours = Math.floor(totalMinutes / 60);
  const days = Math.floor(totalHours / 24);
  const hours = totalHours % 24;
  const minutes = totalMinutes % 60;
  if (days >= 1) {
    return {
      expired: false,
      urgent: false,
      remainingLabel: `Còn ${days} ngày ${hours} giờ`,
    };
  }
  if (totalHours >= 1) {
    return {
      expired: false,
      urgent: totalHours < 12,
      remainingLabel: `Còn ${totalHours} giờ ${minutes} phút`,
    };
  }
  return {
    expired: false,
    urgent: true,
    remainingLabel: `Còn ${totalMinutes} phút`,
  };
}

const CONSIGNMENT_ERROR_MESSAGES: readonly (readonly [ErrorCode, string])[] = [
  [ErrorCode.CONSIGNMENT_NOT_ACCEPTING, 'Film Lab này hiện chưa mở nhận ký gửi thiết bị.'],
  [ErrorCode.CONSIGNMENT_SLOT_FULL, 'Khung giờ bạn chọn đã đầy. Vui lòng chọn khung giờ khác.'],
  [ErrorCode.CONSIGNMENT_SLOT_INVALID, 'Khung giờ hẹn không hợp lệ hoặc ngoài giờ mở cửa của Lab.'],
  [
    ErrorCode.CONSIGNMENT_BOOKING_LIMIT_EXCEEDED,
    'Bạn đã đạt giới hạn lịch hẹn ký gửi đang chờ kiểm định.',
  ],
  [ErrorCode.CONSIGNMENT_BOOKING_NOT_FOUND, 'Không tìm thấy lịch hẹn ký gửi tương ứng.'],
  [
    ErrorCode.CONSIGNMENT_CHECK_CODE_INVALID,
    'Hạng mục kiểm định không phù hợp với loại thiết bị đã chọn.',
  ],
  [ErrorCode.CONSIGNMENT_OFFER_NOT_FOUND, 'Không tìm thấy đề xuất giá thuộc tài khoản của bạn.'],
  [
    ErrorCode.CONSIGNMENT_OFFER_EXPIRED,
    'Đề xuất giá đã hết hạn phản hồi. Vui lòng tải lại để xem trạng thái mới nhất.',
  ],
  [
    ErrorCode.CONSIGNMENT_OFFER_MAX_ROUNDS_EXCEEDED,
    'Đã vượt quá số vòng thương lượng tối đa cho thiết bị này.',
  ],
  [
    ErrorCode.ACCOUNT_SUSPENDED,
    'Tài khoản của bạn đang tạm bị đình chỉ nên không thể thực hiện thao tác này.',
  ],
  [ErrorCode.CONSIGNMENT_LISTING_NOT_FOUND, 'Tin đăng ký gửi không tồn tại hoặc đã ngừng mở bán.'],
  [ErrorCode.CONSIGNMENT_ITEM_NOT_FOUND, 'Không tìm thấy thiết bị ký gửi hoặc biên bản kiểm định.'],
  [
    ErrorCode.CONSIGNMENT_LISTING_UNAVAILABLE,
    'Thiết bị này đã có người đặt mua hoặc tạm khóa thanh toán.',
  ],
  [
    ErrorCode.CONSIGNMENT_SELF_PURCHASE_FORBIDDEN,
    'Bạn không thể tự mua thiết bị ký gửi của chính mình.',
  ],
  [
    ErrorCode.CONSIGNMENT_STATUS_CONFLICT,
    'Trạng thái ký gửi không còn hợp lệ để thực hiện thao tác này.',
  ],
  [
    ErrorCode.PAYMENT_GATEWAY_NOT_CONFIGURED,
    'Cổng thanh toán VNPay tạm thời chưa sẵn sàng trên máy chủ.',
  ],
  [ErrorCode.PAYMENT_NOT_FOUND, 'Không tìm thấy giao dịch thanh toán tương ứng.'],
  [ErrorCode.LAB_NOT_FOUND, 'Không tìm thấy Film Lab được chọn.'],
  [ErrorCode.PAYOUT_ACCOUNT_NOT_FOUND, 'Bạn chưa thiết lập tài khoản ngân hàng nhận tiền ký gửi.'],
  [
    ErrorCode.PAYOUT_ACCOUNT_REQUIRED,
    'Bạn cần thiết lập tài khoản ngân hàng nhận tiền ký gửi trước khi thực hiện.',
  ],
  [
    ErrorCode.CONSIGNMENT_RETURN_WINDOW_EXPIRED,
    'Đã quá thời hạn 7 ngày để gửi yêu cầu trả hàng kể từ lúc nhận thiết bị.',
  ],
  [
    ErrorCode.LISTING_LOCKED,
    'Tin đăng hiện đang được giữ chỗ cho giao dịch mua nên không thể thay đổi.',
  ],
  [
    ErrorCode.LISTING_VERSION_CONFLICT,
    'Thông tin tin đăng vừa được cập nhật. Vui lòng tải lại trước khi thử lại.',
  ],
];

export function mapConsignmentApiError(
  error: unknown,
  fallback = 'Không thể xử lý yêu cầu ký gửi.',
): string {
  if (isNetworkError(error)) {
    return 'Không thể kết nối máy chủ FilmLink. Vui lòng kiểm tra mạng và thử lại.';
  }
  const detail = normalizeProblemDetail(error);
  if (detail.status === 401) {
    return 'Phiên đăng nhập đã hết hạn. Vui lòng đăng nhập lại để tiếp tục.';
  }
  if (detail.status === 403) {
    return 'Tài khoản của bạn không có quyền thực hiện thao tác này.';
  }
  for (const [code, message] of CONSIGNMENT_ERROR_MESSAGES) {
    if (hasErrorCode(error, code)) {
      return message;
    }
  }
  return getErrorMessage(error, fallback);
}

export function validateCounterOfferInput(
  priceText: string,
  justification: string,
):
  | { readonly error: string }
  | { readonly error: null; readonly priceVnd: number; readonly justification: string } {
  const cleaned = priceText.replace(/[\s.,]/g, '').trim();
  if (!cleaned || !/^\d+$/.test(cleaned)) {
    return { error: 'Vui lòng nhập mức giá phản đề xuất hợp lệ (VNĐ).' };
  }
  const priceVnd = Number(cleaned);
  if (!Number.isSafeInteger(priceVnd) || priceVnd < 1 || priceVnd > 500_000_000) {
    return { error: 'Mức giá phản đề xuất phải từ 1 ₫ đến 500.000.000 ₫.' };
  }
  const trimmedJustification = justification.trim();
  if (!trimmedJustification) {
    return { error: 'Vui lòng nhập lý do phản đề xuất giá.' };
  }
  if (trimmedJustification.length > 500) {
    return { error: 'Lý do phản đề xuất không được vượt quá 500 ký tự.' };
  }
  return {
    error: null,
    priceVnd,
    justification: trimmedJustification,
  };
}

export function validateRejectOfferReason(
  reason: string,
): { readonly error: string } | { readonly error: null; readonly reason?: string } {
  const trimmed = reason.trim();
  if (trimmed.length > 500) {
    return { error: 'Lý do từ chối không được vượt quá 500 ký tự.' };
  }
  return trimmed ? { error: null, reason: trimmed } : { error: null };
}

export function isPriceReductionOffer(
  offer: { readonly purpose?: PriceOfferPurpose } | null | undefined,
): boolean {
  return offer?.purpose === PriceOfferPurpose.PRICE_REDUCTION;
}

export function validateExpiryChoiceForm({
  choice,
  newPriceText,
  currentPriceVnd,
  justification,
}: {
  readonly choice: ConsignmentExpiryChoice;
  readonly newPriceText: string;
  readonly currentPriceVnd?: number | null;
  readonly justification: string;
}):
  | { readonly ok: true; readonly payload: ConsignmentExpiryChoiceRequest }
  | { readonly ok: false; readonly error: string } {
  if (choice !== ConsignmentExpiryChoice.REDUCE_PRICE) {
    return { ok: true, payload: { choice } };
  }
  const cleaned = newPriceText.replace(/[\s.,]/g, '').trim();
  if (!cleaned || !/^\d+$/.test(cleaned)) {
    return { ok: false, error: 'Vui lòng nhập mức giá đề xuất mới hợp lệ (VNĐ).' };
  }
  const newPriceVnd = Number(cleaned);
  if (!Number.isSafeInteger(newPriceVnd) || newPriceVnd < 1 || newPriceVnd > 500_000_000) {
    return { ok: false, error: 'Giá đề xuất mới phải từ 1 ₫ đến 500.000.000 ₫.' };
  }
  if (
    typeof currentPriceVnd === 'number' &&
    currentPriceVnd > 0 &&
    newPriceVnd >= currentPriceVnd
  ) {
    return {
      ok: false,
      error: 'Giá đề xuất mới phải thấp hơn giá bán hiện tại.',
    };
  }
  const trimmedJustification = justification.trim();
  if (trimmedJustification.length > 500) {
    return { ok: false, error: 'Lý do đề xuất giảm giá không được vượt quá 500 ký tự.' };
  }
  return {
    ok: true,
    payload: {
      choice,
      newPriceVnd,
      ...(trimmedJustification ? { justification: trimmedJustification } : {}),
    },
  };
}

export const MIN_BUYER_RETURN_REASON_CHARS = 20;
export const MAX_BUYER_RETURN_REASON_CHARS = 2000;

export function validateBuyerReturnRequestForm(reason: string, photoCount: number): string | null {
  const trimmed = reason.trim();
  if (trimmed.length < MIN_BUYER_RETURN_REASON_CHARS) {
    return `Lý do trả hàng phải có ít nhất ${MIN_BUYER_RETURN_REASON_CHARS} ký tự.`;
  }
  if (trimmed.length > MAX_BUYER_RETURN_REASON_CHARS) {
    return `Lý do trả hàng không được vượt quá ${MAX_BUYER_RETURN_REASON_CHARS} ký tự.`;
  }
  if (photoCount < MIN_CONSIGNMENT_RETURN_PHOTOS) {
    return `Vui lòng đính kèm tối thiểu ${MIN_CONSIGNMENT_RETURN_PHOTOS} ảnh bằng chứng.`;
  }
  if (photoCount > MAX_CONSIGNMENT_RETURN_PHOTOS) {
    return `Chỉ được đính kèm tối đa ${MAX_CONSIGNMENT_RETURN_PHOTOS} ảnh bằng chứng.`;
  }
  return null;
}
