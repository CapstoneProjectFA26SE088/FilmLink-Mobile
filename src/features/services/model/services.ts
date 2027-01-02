import { z } from 'zod';
import type {
  ConfirmedProfileRequest,
  CreateServiceOrderRequest,
  FilmLabOpeningHour,
  FilmRollWarningResponse,
  OrderPrintLineRequest,
  PublicFilmLabResponse,
  PublicPrintPriceTier,
  PublicServicePackage,
  ScanPrintProfile,
  ScanPrintProfileRangesResponse,
  ServiceOrderQuoteResponse,
  SubmitServiceOrderRequest,
} from '@/shared/api';
import {
  ErrorCode,
  HandoverMethod,
  MAX_EXPOSURE_COUNT,
  MAX_PUSH_PULL_STOPS,
  MAX_ROLL_COUNT,
  MAX_SHOOTING_ISO,
  MIN_EXPOSURE_COUNT,
  MIN_PUSH_PULL_STOPS,
  MIN_ROLL_COUNT,
  MIN_SHOOTING_ISO,
  PAPER_SURFACE_LABELS,
  PaperSurface,
  PaymentMethod,
  PROFILE_SOURCE_LABELS,
  ProfileSource,
  type ReorderBookingSeed,
  ServiceTier,
} from '@/shared/domain';
import {
  formatDateVn,
  getErrorMessage,
  hasErrorCode,
  isNetworkError,
  normalizeProblemDetail,
} from '@/shared/lib';

export type LiveBookingRollInput = {
  readonly servicePackageId: number;
  readonly filmFormatId: number;
  readonly servicePackageScanOptionId?: number | null;
  readonly filmStockId?: number | null;
  readonly filmStockNameText?: string | null;
  readonly exposureCount: number;
  readonly shootingIso: number;
  readonly pushPullStops: number;
  readonly crossProcessConfirmed?: boolean;
};

export type LiveBookingInput = {
  readonly filmLabId: number;
  readonly serviceTier?: ServiceTier;
  readonly paymentMethod?: typeof PaymentMethod.PAY_AT_LAB | typeof PaymentMethod.ONLINE;
  readonly rolls: readonly LiveBookingRollInput[];
  readonly printLines?: readonly OrderPrintLineRequest[];
  readonly profile?: ConfirmedProfileRequest | null;
  readonly filmHandoverMethod: HandoverMethod;
  readonly specialRequest?: string;
  readonly customerAddressLine?: string;
  readonly customerDistrict?: string;
  readonly customerProvince?: string;
  readonly customerPhone?: string;
  readonly pickupWindowStartAt?: string;
  readonly pickupWindowEndAt?: string;
};

export const LiveBookingPrintLineDraftSchema = z.object({
  id: z.string().min(1),
  printSizeId: z.number().int().positive(),
  quantity: z.number().int().min(1).max(500),
  rollSequence: z.number().int().min(1).max(20).nullable(),
});
export type LiveBookingPrintLineDraft = z.infer<typeof LiveBookingPrintLineDraftSchema>;

export const LiveBookingProfileDraftSchema = z.object({
  source: z.enum(ProfileSource),
  profile: z.object({
    scan: z.object({
      temperature: z.number().int().min(-100).max(100),
      tint: z.number().int().min(-100).max(100),
      saturation: z.number().int().min(-100).max(100),
      contrast: z.number().int().min(-100).max(100),
      density: z.number().min(-2).max(2),
    }),
    print: z.object({
      brightness: z.number().int().min(-100).max(100),
      cyan: z.number().int().min(-50).max(50),
      magenta: z.number().int().min(-50).max(50),
      yellow: z.number().int().min(-50).max(50),
      paperSurface: z.enum(PaperSurface),
    }),
  }),
});
export type LiveBookingProfileDraft = z.infer<typeof LiveBookingProfileDraftSchema>;

export const LiveBookingRollDraftSchema = z.object({
  id: z.string().min(1),
  filmStockId: z.number().int().positive().nullable(),
  filmStockNameText: z.string(),
  servicePackageId: z.number().int().positive().nullable(),
  scanOptionId: z.number().int().positive().nullable(),
  exposureCount: z.number().int().min(MIN_EXPOSURE_COUNT).max(MAX_EXPOSURE_COUNT),
  shootingIso: z.number().int().min(MIN_SHOOTING_ISO).max(MAX_SHOOTING_ISO),
  pushPullStops: z.number().int().min(MIN_PUSH_PULL_STOPS).max(MAX_PUSH_PULL_STOPS),
  crossProcessConfirmed: z.boolean().optional().default(false),
});

export type LiveBookingRollDraft = z.infer<typeof LiveBookingRollDraftSchema>;

export const LiveBookingDraftSchema = z.object({
  serviceTier: z
    .enum([ServiceTier.STANDARD, ServiceTier.EXPRESS])
    .optional()
    .default(ServiceTier.STANDARD),
  paymentMethod: z
    .enum([PaymentMethod.PAY_AT_LAB, PaymentMethod.ONLINE])
    .default(PaymentMethod.PAY_AT_LAB),
  rolls: z.array(LiveBookingRollDraftSchema).min(MIN_ROLL_COUNT).max(MAX_ROLL_COUNT),
  printLines: z.array(LiveBookingPrintLineDraftSchema).max(20).optional().default([]),
  confirmedProfile: LiveBookingProfileDraftSchema.nullable().optional().default(null),
  handoverMethod: z.enum([HandoverMethod.SELF_DROP_OFF, HandoverMethod.PICKUP]),
  specialRequest: z.string(),
  customerAddressLine: z.string(),
  customerDistrict: z.string(),
  customerProvince: z.string(),
  customerPhone: z.string(),
  pickupWindowStartAt: z.string(),
  pickupWindowEndAt: z.string(),
});

export type LiveBookingDraft = z.infer<typeof LiveBookingDraftSchema>;

let rollDraftSequence = 0;

function nextRollDraftId(): string {
  rollDraftSequence += 1;
  return `roll-${Date.now()}-${rollDraftSequence}`;
}

export function createBookingRollDraft(
  servicePackageId: number | null = null,
): LiveBookingRollDraft {
  return {
    id: nextRollDraftId(),
    filmStockId: null,
    filmStockNameText: '',
    servicePackageId,
    scanOptionId: null,
    exposureCount: 36,
    shootingIso: 400,
    pushPullStops: 0,
    crossProcessConfirmed: false,
  };
}

export function addBookingRoll(
  rolls: readonly LiveBookingRollDraft[],
  defaultPackageId: number | null = null,
): readonly LiveBookingRollDraft[] {
  if (rolls.length >= MAX_ROLL_COUNT) {
    return rolls;
  }
  return [...rolls, createBookingRollDraft(defaultPackageId)];
}

export function duplicateBookingRoll(
  rolls: readonly LiveBookingRollDraft[],
  index: number,
): readonly LiveBookingRollDraft[] {
  const source = rolls[index];
  if (!source || rolls.length >= MAX_ROLL_COUNT) {
    return rolls;
  }
  const clone: LiveBookingRollDraft = { ...source, id: nextRollDraftId() };
  return [...rolls.slice(0, index + 1), clone, ...rolls.slice(index + 1)];
}

export function removeBookingRoll(
  rolls: readonly LiveBookingRollDraft[],
  index: number,
): readonly LiveBookingRollDraft[] {
  if (rolls.length <= MIN_ROLL_COUNT || index < 0 || index >= rolls.length) {
    return rolls;
  }
  return rolls.filter((_, idx) => idx !== index);
}

export function updateBookingRoll(
  rolls: readonly LiveBookingRollDraft[],
  index: number,
  updater: (roll: LiveBookingRollDraft) => LiveBookingRollDraft,
): readonly LiveBookingRollDraft[] {
  return rolls.map((roll, idx) => (idx === index ? updater(roll) : roll));
}

export function resolveRollPackage(
  lab: PublicFilmLabResponse,
  rollPackageId: number | null,
  fallbackPackage: PublicServicePackage | null,
): PublicServicePackage | null {
  if (rollPackageId !== null) {
    const matched = lab.packages.find((pkg) => pkg.id === rollPackageId);
    if (matched) {
      return matched;
    }
  }
  if (fallbackPackage && lab.packages.some((pkg) => pkg.id === fallbackPackage.id)) {
    return fallbackPackage;
  }
  return lab.packages[0] ?? null;
}

export function resolveScanOptionId(
  pkg: PublicServicePackage,
  draftScanOptionId: number | null,
): number | null {
  if (draftScanOptionId === null) {
    return null;
  }
  return pkg.scanOptions.some((opt) => opt.id === draftScanOptionId) ? draftScanOptionId : null;
}

const DAY_LABELS: Readonly<Record<number, string>> = {
  1: 'T2',
  2: 'T3',
  3: 'T4',
  4: 'T5',
  5: 'T6',
  6: 'T7',
  7: 'CN',
};

const SERVICE_ERROR_MESSAGES: ReadonlyArray<readonly [ErrorCode, string]> = [
  [ErrorCode.LAB_NOT_FOUND, 'Phòng Lab hiện không tồn tại hoặc tạm ngưng nhận đơn.'],
  [ErrorCode.ORDER_LAB_NOT_ACCEPTING, 'Phòng Lab hiện tạm ngưng tiếp nhận đơn hàng mới.'],
  [ErrorCode.ORDER_PACKAGE_NOT_ORDERABLE, 'Gói dịch vụ đã ngừng cung cấp hoặc không hợp lệ.'],
  [ErrorCode.ORDER_FILM_FORMAT_MISMATCH, 'Khổ phim không tương thích với gói dịch vụ đã chọn.'],
  [ErrorCode.ORDER_SCAN_OPTION_INVALID, 'Tùy chọn scan không hợp lệ cho gói dịch vụ này.'],
  [ErrorCode.ORDER_PUSH_PULL_NOT_AVAILABLE, 'Gói dịch vụ này không hỗ trợ Push/Pull.'],
  [ErrorCode.ORDER_FILM_STOCK_INVALID, 'Thông tin dòng phim không hợp lệ.'],
  [ErrorCode.ORDER_OPTION_NOT_SUPPORTED, 'Phương thức hoặc tùy chọn đơn hàng chưa được hỗ trợ.'],
  [ErrorCode.ORDER_SCHEDULE_INFEASIBLE, 'Lịch hẹn hiện tại không khả dụng tại Phòng Lab.'],
  [
    ErrorCode.ORDER_PRINT_SIZE_NOT_OFFERED,
    'Khổ ảnh in đã chọn không được Phòng Lab hỗ trợ hoặc tạm ngừng.',
  ],
  [
    ErrorCode.ORDER_EXPRESS_NOT_OFFERED,
    'Phòng Lab này hiện không hỗ trợ gói Ưu tiên (Express). Vui lòng chọn gói Tiêu chuẩn.',
  ],
  [
    ErrorCode.ORDER_CROSS_PROCESS_UNCONFIRMED,
    'Vui lòng tích xác nhận tráng chéo quy trình (Cross-Process) trước khi đặt đơn.',
  ],
  [
    ErrorCode.ORDER_FILM_PROCESS_INCOMPATIBLE,
    'Quy trình tráng không tương thích với loại phim đã chọn. Vui lòng đổi gói dịch vụ.',
  ],
  [
    ErrorCode.AI_PROFILE_NOT_RELEVANT,
    'Mô tả chưa liên quan đến màu sắc hoặc phong cách scan/in. Hãy mô tả rõ tone màu mong muốn.',
  ],
];

function formatOpeningSlot(hour: FilmLabOpeningHour): string {
  if (hour.closed) {
    return 'Nghỉ';
  }
  if (hour.opensAt && hour.closesAt) {
    return `${hour.opensAt.slice(0, 5)}–${hour.closesAt.slice(0, 5)}`;
  }
  return 'Mở cửa';
}

function formatDayLabel(dayOfWeek: number): string {
  return DAY_LABELS[dayOfWeek] ?? `T${dayOfWeek}`;
}

export function formatOpeningHoursSummary(hours: readonly FilmLabOpeningHour[]): string {
  if (hours.length === 0) {
    return 'Liên hệ Phòng Lab để biết giờ mở cửa';
  }
  const sorted = [...hours].sort((a, b) => a.dayOfWeek - b.dayOfWeek);
  const groups: Array<{ startDay: number; endDay: number; slot: string }> = [];

  for (const hour of sorted) {
    const slot = formatOpeningSlot(hour);
    const prev = groups[groups.length - 1];
    if (prev && prev.slot === slot && prev.endDay + 1 === hour.dayOfWeek) {
      prev.endDay = hour.dayOfWeek;
    } else {
      groups.push({ startDay: hour.dayOfWeek, endDay: hour.dayOfWeek, slot });
    }
  }

  return groups
    .map((group) => {
      const range =
        group.startDay === group.endDay
          ? formatDayLabel(group.startDay)
          : `${formatDayLabel(group.startDay)}–${formatDayLabel(group.endDay)}`;
      return `${range}: ${group.slot}`;
    })
    .join(' · ');
}

export function clampRollCount(current: number, delta: number): number {
  return Math.min(MAX_ROLL_COUNT, Math.max(MIN_ROLL_COUNT, Math.round(current + delta)));
}

export function clampPushPullStops(current: number, delta: number): number {
  return Math.min(MAX_PUSH_PULL_STOPS, Math.max(MIN_PUSH_PULL_STOPS, Math.round(current + delta)));
}

export function clampExposureCount(current: number, delta: number): number {
  return Math.min(MAX_EXPOSURE_COUNT, Math.max(MIN_EXPOSURE_COUNT, Math.round(current + delta)));
}

export function clampShootingIso(iso: number): number {
  return Math.min(MAX_SHOOTING_ISO, Math.max(MIN_SHOOTING_ISO, Math.round(iso)));
}

export function buildPickupWindowRange(
  preset: 'MORNING' | 'AFTERNOON',
  baseDate: Date = new Date(),
): { readonly startAt: string; readonly endAt: string } {
  const vnNow = new Date(baseDate.getTime() + 7 * 60 * 60 * 1000);
  vnNow.setUTCDate(vnNow.getUTCDate() + 1);
  const datePart = vnNow.toISOString().slice(0, 10);
  if (preset === 'AFTERNOON') {
    return {
      startAt: `${datePart}T14:00:00+07:00`,
      endAt: `${datePart}T17:00:00+07:00`,
    };
  }
  return {
    startAt: `${datePart}T09:00:00+07:00`,
    endAt: `${datePart}T12:00:00+07:00`,
  };
}

function trimToOptional(value: string | undefined, maxLength: number): string | undefined {
  const trimmed = value?.trim();
  return trimmed ? trimmed.slice(0, maxLength) : undefined;
}

function resolveRollStockSelection(roll: {
  readonly filmStockId?: number | null;
  readonly filmStockNameText?: string | null;
}): {
  readonly filmStockId: number | null;
  readonly filmStockNameText: string | null;
} {
  const validStockId =
    typeof roll.filmStockId === 'number' &&
    Number.isInteger(roll.filmStockId) &&
    roll.filmStockId > 0
      ? roll.filmStockId
      : null;
  if (validStockId !== null) {
    return { filmStockId: validStockId, filmStockNameText: null };
  }
  const customName = trimToOptional(roll.filmStockNameText ?? undefined, 100) ?? null;
  return { filmStockId: null, filmStockNameText: customName };
}

function buildPickupFields(input: LiveBookingInput): Partial<CreateServiceOrderRequest> {
  if (input.filmHandoverMethod !== HandoverMethod.PICKUP) {
    return {};
  }
  const address = trimToOptional(input.customerAddressLine, 255);
  const district = trimToOptional(input.customerDistrict, 100);
  const province = trimToOptional(input.customerProvince, 100);
  const phone = input.customerPhone?.replace(/\s+/g, '');
  const startAt = input.pickupWindowStartAt?.trim();
  const endAt = input.pickupWindowEndAt?.trim();
  return {
    ...(address ? { customerAddressLine: address } : {}),
    ...(district ? { customerDistrict: district } : {}),
    ...(province ? { customerProvince: province } : {}),
    ...(phone ? { customerPhone: phone } : {}),
    ...(startAt ? { pickupWindowStartAt: startAt } : {}),
    ...(endAt ? { pickupWindowEndAt: endAt } : {}),
  };
}

function toOrderRollPayload(roll: LiveBookingRollInput) {
  const { filmStockId, filmStockNameText } = resolveRollStockSelection(roll);
  const scanOptionId =
    typeof roll.servicePackageScanOptionId === 'number' && roll.servicePackageScanOptionId > 0
      ? roll.servicePackageScanOptionId
      : null;
  return {
    filmStockId,
    filmStockNameText,
    filmFormatId: roll.filmFormatId,
    exposureCount: clampExposureCount(roll.exposureCount, 0),
    shootingIso: clampShootingIso(roll.shootingIso),
    servicePackageId: roll.servicePackageId,
    servicePackageScanOptionId: scanOptionId,
    pushPullStops: clampPushPullStops(roll.pushPullStops, 0),
    ...(roll.crossProcessConfirmed ? { crossProcessConfirmed: true } : {}),
  };
}

export function buildLiveOrderPayload(input: LiveBookingInput): CreateServiceOrderRequest {
  const specialRequest = trimToOptional(input.specialRequest, 500);
  const rolls = input.rolls.slice(0, MAX_ROLL_COUNT).map(toOrderRollPayload);
  const printLines = input.printLines?.slice(0, 20).map((line) => ({
    printSizeId: line.printSizeId,
    quantity: clampPrintQuantity(line.quantity, 0),
    rollSequence:
      line.rollSequence !== null &&
      line.rollSequence !== undefined &&
      line.rollSequence >= 1 &&
      line.rollSequence <= rolls.length
        ? line.rollSequence
        : null,
  }));

  return {
    filmLabId: input.filmLabId,
    serviceTier: input.serviceTier ?? ServiceTier.STANDARD,
    filmHandoverMethod: input.filmHandoverMethod,
    paymentMethod: input.paymentMethod ?? PaymentMethod.PAY_AT_LAB,
    ...(specialRequest ? { specialRequest } : {}),
    ...buildPickupFields(input),
    rolls,
    ...(printLines && printLines.length > 0 ? { printLines } : {}),
    ...(input.profile ? { profile: input.profile } : {}),
  };
}

export const MAX_PRINT_LINES_PER_ORDER = 20;
export const MAX_PRINT_QUANTITY_PER_LINE = 500;

export const DEFAULT_SCAN_PRINT_PROFILE_RANGES: ScanPrintProfileRangesResponse = {
  scan: {
    temperature: { min: -100, max: 100, step: 1 },
    tint: { min: -100, max: 100, step: 1 },
    saturation: { min: -100, max: 100, step: 1 },
    contrast: { min: -100, max: 100, step: 1 },
    density: { min: -2, max: 2, step: 0.1 },
  },
  print: {
    brightness: { min: -100, max: 100, step: 1 },
    cyan: { min: -50, max: 50, step: 1 },
    magenta: { min: -50, max: 50, step: 1 },
    yellow: { min: -50, max: 50, step: 1 },
  },
  paperSurfaces: [PaperSurface.GLOSS, PaperSurface.LUSTRE, PaperSurface.MATTE],
  defaultPaperSurface: PaperSurface.LUSTRE,
};

export { PAPER_SURFACE_LABELS, PROFILE_SOURCE_LABELS };

export const NEUTRAL_SCAN_PRINT_PROFILE: ScanPrintProfile = {
  scan: { temperature: 0, tint: 0, saturation: 0, contrast: 0, density: 0 },
  print: { brightness: 0, cyan: 0, magenta: 0, yellow: 0, paperSurface: PaperSurface.LUSTRE },
};

export const PROFILE_FIELD_LABELS: Readonly<Record<string, string>> = {
  temperature: 'Nhiệt độ màu',
  tint: 'Ám sắc (Tint)',
  saturation: 'Độ bão hòa',
  contrast: 'Tương phản',
  density: 'Mật độ (EV)',
  brightness: 'Độ sáng bản in',
  cyan: 'Cyan',
  magenta: 'Magenta',
  yellow: 'Yellow',
  paperSurface: 'Bề mặt giấy',
};

export function clampPrintQuantity(current: number, delta: number): number {
  const safe = Number.isFinite(current) ? current : 1;
  return Math.min(MAX_PRINT_QUANTITY_PER_LINE, Math.max(1, Math.round(safe + delta)));
}

export function resolvePrintTierUnitPrice(
  tiers: readonly PublicPrintPriceTier[],
  quantity: number,
): number | null {
  if (!Number.isFinite(quantity) || quantity < 1 || tiers.length === 0) {
    return null;
  }
  const sorted = [...tiers].sort((a, b) => a.minQuantity - b.minQuantity);
  let matched: PublicPrintPriceTier | null = null;
  for (const tier of sorted) {
    if (tier.minQuantity <= quantity) {
      matched = tier;
    } else {
      break;
    }
  }
  return matched ? matched.unitPriceVnd : null;
}

export function addBookingPrintLine(
  lines: readonly LiveBookingPrintLineDraft[],
  printSizeId: number,
): readonly LiveBookingPrintLineDraft[] {
  if (lines.length >= MAX_PRINT_LINES_PER_ORDER) {
    return lines;
  }
  return [
    ...lines,
    {
      id: nextRollDraftId(),
      printSizeId,
      quantity: 10,
      rollSequence: null,
    },
  ];
}

export function updateBookingPrintLine(
  lines: readonly LiveBookingPrintLineDraft[],
  index: number,
  updater: (line: LiveBookingPrintLineDraft) => LiveBookingPrintLineDraft,
): readonly LiveBookingPrintLineDraft[] {
  return lines.map((line, idx) => (idx === index ? updater(line) : line));
}

export function removeBookingPrintLine(
  lines: readonly LiveBookingPrintLineDraft[],
  index: number,
): readonly LiveBookingPrintLineDraft[] {
  if (index < 0 || index >= lines.length) {
    return lines;
  }
  return lines.filter((_, idx) => idx !== index);
}

export function sanitizePrintLinesForRollCount(
  lines: readonly LiveBookingPrintLineDraft[],
  rollCount: number,
): readonly LiveBookingPrintLineDraft[] {
  return lines.map((line) =>
    line.rollSequence !== null && line.rollSequence > rollCount
      ? { ...line, rollSequence: null }
      : line,
  );
}

export function reconcilePrintLinesForLab(
  lines: readonly LiveBookingPrintLineDraft[],
  printPrices: ReadonlyArray<{ readonly printSizeId: number }>,
): readonly LiveBookingPrintLineDraft[] {
  if (printPrices.length === 0 || lines.length === 0) {
    return [];
  }
  const offeredIds = new Set(printPrices.map((price) => price.printSizeId));
  return lines.filter((line) => offeredIds.has(line.printSizeId));
}

export function stepScanPrintNumber(
  current: number,
  deltaSteps: number,
  min: number,
  max: number,
  step: number,
): number {
  const next = current + deltaSteps * step;
  const clamped = Math.min(max, Math.max(min, next));
  return step < 1 ? Math.round(clamped * 10) / 10 : Math.round(clamped);
}

export function formatScanProfileSummary(scan: ScanPrintProfile['scan']): string {
  return `Nhiệt ${scan.temperature} · Tint ${scan.tint} · Bão hòa ${scan.saturation} · Tương phản ${scan.contrast} · Density ${scan.density.toFixed(1)}`;
}

export function formatPrintProfileSummary(print: ScanPrintProfile['print']): string {
  const surface = print.paperSurface
    ? PAPER_SURFACE_LABELS[print.paperSurface]
    : PAPER_SURFACE_LABELS[PaperSurface.LUSTRE];
  return `Sáng ${print.brightness} · CMY ${print.cyan}/${print.magenta}/${print.yellow} · ${surface}`;
}

export function buildSubmitOrderPayload(
  input: LiveBookingInput,
  idempotencyKey: string,
): SubmitServiceOrderRequest {
  return {
    ...buildLiveOrderPayload(input),
    idempotencyKey,
  };
}

export function extractExpressFullAvailableFrom(error: unknown): string | null {
  if (!hasErrorCode(error, ErrorCode.ORDER_EXPRESS_FULL)) {
    return null;
  }
  const value = normalizeProblemDetail(error).expressAvailableFrom;
  return typeof value === 'string' && value.trim().length > 0 ? value.trim() : null;
}

export function isExpressFullError(error: unknown): boolean {
  return hasErrorCode(error, ErrorCode.ORDER_EXPRESS_FULL);
}

export type QuoteRollWarningSummary = {
  readonly warningsByRollSequence: Readonly<Record<number, readonly FilmRollWarningResponse[]>>;
  readonly hasIncompatibleProcess: boolean;
  readonly crossProcessSequences: readonly number[];
  readonly unconfirmedCrossProcessSequences: readonly number[];
};

export function summarizeQuoteRollWarnings(
  quote: ServiceOrderQuoteResponse | null,
  rolls: readonly Pick<LiveBookingRollDraft, 'crossProcessConfirmed'>[],
): QuoteRollWarningSummary {
  if (!quote) {
    return {
      warningsByRollSequence: {},
      hasIncompatibleProcess: false,
      crossProcessSequences: [],
      unconfirmedCrossProcessSequences: [],
    };
  }
  const warningsByRollSequence: Record<number, readonly FilmRollWarningResponse[]> = {};
  const crossProcessSequences: number[] = [];
  const unconfirmedCrossProcessSequences: number[] = [];
  let hasIncompatibleProcess = false;

  for (const roll of quote.rolls) {
    const warnings = roll.film?.warnings ?? [];
    if (warnings.length > 0) {
      warningsByRollSequence[roll.rollSequence] = warnings;
    }
    if (warnings.some((item) => item.code === 'INCOMPATIBLE_PROCESS')) {
      hasIncompatibleProcess = true;
    }
    if (warnings.some((item) => item.code === 'CROSS_PROCESS')) {
      crossProcessSequences.push(roll.rollSequence);
      const draftRoll = rolls[roll.rollSequence - 1];
      if (!draftRoll?.crossProcessConfirmed) {
        unconfirmedCrossProcessSequences.push(roll.rollSequence);
      }
    }
  }

  return {
    warningsByRollSequence,
    hasIncompatibleProcess,
    crossProcessSequences,
    unconfirmedCrossProcessSequences,
  };
}

export function formatExpressTierCaption(lab: PublicFilmLabResponse): string {
  if (!lab.expressAvailable) {
    return 'Phòng Lab này hiện chưa hỗ trợ gói Ưu tiên (Express).';
  }
  const surcharge = lab.expressSurchargePercent ?? 0;
  const days = lab.expressCommitmentWorkingDays;
  const parts = [surcharge > 0 ? `+${surcharge}% phụ phí` : 'Không phụ phí'];
  if (typeof days === 'number' && days > 0) {
    parts.push(`cam kết ${days} ngày làm việc`);
  }
  return parts.join(' · ');
}

export function mapServiceApiError(error: unknown): string {
  if (isNetworkError(error)) {
    return 'Không thể kết nối tới máy chủ FilmLink. Vui lòng kiểm tra kết nối mạng.';
  }
  if (hasErrorCode(error, ErrorCode.ORDER_EXPRESS_FULL)) {
    const availableFrom = extractExpressFullAvailableFrom(error);
    if (availableFrom) {
      return `Lịch Express đã kín suất. Dự kiến mở lại từ ${formatDateVn(availableFrom)}. Bạn có thể chuyển về gói Tiêu chuẩn.`;
    }
    return 'Lịch Express hiện đã kín suất. Bạn có thể chuyển về gói Tiêu chuẩn để đặt ngay.';
  }
  for (const [code, message] of SERVICE_ERROR_MESSAGES) {
    if (hasErrorCode(error, code)) {
      return message;
    }
  }
  const detail = getErrorMessage(error);
  return detail || 'Không thể xử lý yêu cầu dịch vụ Phòng Lab. Vui lòng thử lại.';
}

export function normalizeProcessCode(raw: string): string {
  return raw.replace(/[^a-zA-Z0-9]/g, '').toUpperCase();
}

export function matchCatalogProcessIdByCode(
  processes: ReadonlyArray<{
    readonly id: number;
    readonly code: string;
    readonly displayName: string;
  }>,
  rawCode: string,
): number | null {
  const target = normalizeProcessCode(rawCode);
  if (!target) {
    return null;
  }
  const matched = processes.find(
    (item) =>
      normalizeProcessCode(item.code) === target ||
      normalizeProcessCode(item.displayName) === target,
  );
  return matched ? matched.id : null;
}

export type ReorderDraftApplicationResult = {
  readonly draft: LiveBookingDraft;
  readonly primaryPackage: PublicServicePackage;
  readonly replacedRollCount: number;
  readonly expressDowngraded: boolean;
  readonly notice: string | null;
};

export function applyReorderSeedToBookingDraft(
  seed: ReorderBookingSeed,
  lab: PublicFilmLabResponse,
  fallbackPackage: PublicServicePackage,
  baseDraft: LiveBookingDraft,
): ReorderDraftApplicationResult {
  const packagesById = new Map(lab.packages.map((pkg) => [pkg.id, pkg]));
  let replacedRollCount = 0;

  const rolls: LiveBookingRollDraft[] = seed.rolls.slice(0, MAX_ROLL_COUNT).map((item) => {
    const matched = packagesById.get(item.servicePackageId);
    const activePkg = matched ?? fallbackPackage;
    if (!matched) {
      replacedRollCount += 1;
    }
    const scanOptionId = resolveScanOptionId(activePkg, item.scanOptionId);
    return {
      id: nextRollDraftId(),
      filmStockId: item.filmStockId,
      filmStockNameText: item.filmStockId ? '' : item.filmStockNameText,
      servicePackageId: activePkg.id,
      scanOptionId,
      exposureCount: clampExposureCount(item.exposureCount, 0),
      shootingIso: clampShootingIso(item.shootingIso),
      pushPullStops: activePkg.pushPullAvailable ? clampPushPullStops(item.pushPullStops, 0) : 0,
      crossProcessConfirmed: false,
    };
  });

  const safeRolls = rolls.length > 0 ? rolls : baseDraft.rolls;
  const primaryPackage =
    (safeRolls[0]?.servicePackageId
      ? packagesById.get(safeRolls[0].servicePackageId)
      : undefined) ?? fallbackPackage;

  const wantsExpress = seed.serviceTier === ServiceTier.EXPRESS;
  const expressDowngraded = wantsExpress && !lab.expressAvailable;
  const serviceTier = expressDowngraded ? ServiceTier.STANDARD : seed.serviceTier;
  const handoverFallback = seed.handoverMethod === HandoverMethod.PARCEL_SHIPPING;
  const handoverMethod =
    seed.handoverMethod === HandoverMethod.PICKUP
      ? HandoverMethod.PICKUP
      : HandoverMethod.SELF_DROP_OFF;

  const noticeParts: string[] = [];
  if (replacedRollCount > 0) {
    noticeParts.push(
      `${replacedRollCount} cuộn phim sử dụng gói cũ đã ngừng cung cấp và được chuyển sang "${fallbackPackage.packageName}".`,
    );
  }
  if (expressDowngraded) {
    noticeParts.push(
      'Phòng Lab hiện không hỗ trợ gói Ưu tiên (Express) nên đơn đã được chuyển về gói Tiêu chuẩn.',
    );
  }
  if (handoverFallback) {
    noticeParts.push('Phương thức gửi bưu kiện cũ được chuyển sang Tự mang đến Lab.');
  }

  return {
    draft: {
      ...baseDraft,
      serviceTier,
      handoverMethod,
      specialRequest: seed.customerNote ?? '',
      customerAddressLine: seed.pickupAddress ?? '',
      customerDistrict: seed.pickupDistrict ?? '',
      customerProvince: seed.pickupProvince ?? '',
      customerPhone: seed.pickupPhone ?? '',
      pickupWindowStartAt: '',
      pickupWindowEndAt: '',
      rolls: safeRolls,
      printLines: [],
      confirmedProfile: null,
    },
    primaryPackage,
    replacedRollCount,
    expressDowngraded,
    notice: noticeParts.length > 0 ? noticeParts.join(' ') : null,
  };
}
