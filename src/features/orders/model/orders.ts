import {
  type CancellationQuoteResponse,
  isSignedUrlExpiredError,
  type OrderProgressStepResponse,
  type OrderStageRecord,
  type PageResponse,
  type PayAtLabConfirmationStatus,
  type PhotographerOrderProgressRollResponse,
  type ServiceOrderDetailResponse,
} from '@/shared/api';

export { isSignedUrlExpiredError };

import {
  ErrorCode,
  normalizeSearchText,
  OrderProgressState,
  OrderProgressStepCode,
  PROCESSING_STAGE_LABELS,
  PROCESSING_STAGE_ORDER,
  type ProcessingStage,
  ScheduleChangeChoice,
  type ServiceOrder,
  ServiceOrderStatus,
  ShipmentStatus,
} from '@/shared/domain';
import {
  formatDateTimeVn,
  formatFileSize,
  formatVnd,
  getErrorMessage,
  isNetworkError,
  normalizeProblemDetail,
  shortSha256,
} from '@/shared/lib';

export {
  buildOrderHeadline,
  buildOrderJourney,
  isOrderHalted,
  type OrderHeadlineInput,
  type OrderHeadlineOptions,
  type OrderHeadlineResult,
  type OrderJourneyInput,
  type OrderJourneyStep,
  type OrderJourneyStepState,
} from '@/shared/domain';

export type OrderFilterTab = 'active' | 'archive' | 'all';

export function parseOrderTabParam(raw: string | undefined): OrderFilterTab | null {
  if (raw === 'active' || raw === 'archive' || raw === 'all') {
    return raw;
  }
  return null;
}

export function filterArchiveRolls<
  T extends {
    readonly filmStockName: string | null;
    readonly labName: string;
    readonly orderCode: string;
    readonly filmFormatName: string | null;
  },
>(rolls: readonly T[], query: string): readonly T[] {
  const normalized = normalizeSearchText(query);
  if (!normalized) {
    return rolls;
  }
  return rolls.filter((roll) => {
    const haystack = [
      roll.filmStockName ?? '',
      roll.labName,
      roll.orderCode,
      roll.filmFormatName ?? '',
    ]
      .map(normalizeSearchText)
      .join(' ');
    return haystack.includes(normalized);
  });
}

export type OrderStageTimelineItem = {
  readonly stage: ProcessingStage;
  readonly label: string;
  readonly isDone: boolean;
  readonly isCurrent: boolean;
  readonly recordedAt: string | null;
  readonly note: string | null;
  readonly adminReversion: boolean;
};

const CANCELLABLE_ORDER_STATUSES: ReadonlySet<ServiceOrderStatus> = new Set([
  ServiceOrderStatus.AWAITING_PAYMENT,
  ServiceOrderStatus.AWAITING_LAB_CONFIRMATION,
  ServiceOrderStatus.AWAITING_FILM,
  ServiceOrderStatus.AWAITING_MACHINE_ASSIGNMENT,
  ServiceOrderStatus.IN_PROCESSING,
  ServiceOrderStatus.AWAITING_TOP_UP,
]);

const POST_RECEIPT_CANCEL_STATUSES: ReadonlySet<ServiceOrderStatus> = new Set([
  ServiceOrderStatus.AWAITING_MACHINE_ASSIGNMENT,
  ServiceOrderStatus.IN_PROCESSING,
  ServiceOrderStatus.AWAITING_TOP_UP,
]);

export type CancellationQuoteSummary = {
  readonly netPaidLabel: string;
  readonly feeLabel: string;
  readonly refundLabel: string;
};

export function canCancelOrder(status: ServiceOrderStatus): boolean {
  return CANCELLABLE_ORDER_STATUSES.has(status);
}

export function isPostReceiptCancelStatus(status: ServiceOrderStatus): boolean {
  return POST_RECEIPT_CANCEL_STATUSES.has(status);
}

export function formatCancellationQuoteSummary(
  quote: CancellationQuoteResponse,
): CancellationQuoteSummary {
  return {
    netPaidLabel: formatVnd(quote.netPaidVnd),
    feeLabel: `${formatVnd(quote.feeVnd)} (${quote.feeRatePercent}%)`,
    refundLabel: formatVnd(quote.refundVnd),
  };
}

export function canConfirmReceiptOrder(status: ServiceOrderStatus): boolean {
  return status === ServiceOrderStatus.DELIVERED;
}

export const SCHEDULE_CHANGE_ACTIVE_CHOICES: ReadonlyArray<{
  readonly choice: typeof ScheduleChangeChoice.WAIT | typeof ScheduleChangeChoice.CANCEL;
  readonly label: string;
}> = [
  { choice: ScheduleChangeChoice.WAIT, label: 'Chờ tiếp tục' },
  { choice: ScheduleChangeChoice.CANCEL, label: 'Hủy đơn hàng' },
];

export function canAnswerScheduleChangeOrder(status: ServiceOrderStatus): boolean {
  return (
    status === ServiceOrderStatus.AWAITING_MACHINE_ASSIGNMENT ||
    status === ServiceOrderStatus.IN_PROCESSING
  );
}

export function validateScheduleChangeInput(
  changeIdText: string,
  note: string,
):
  | { readonly error: string }
  | { readonly error: null; readonly changeId: number; readonly note?: string } {
  const parsedId = Number(changeIdText.trim());
  if (!Number.isInteger(parsedId) || parsedId <= 0) {
    return { error: 'Mã yêu cầu dời lịch phải là số nguyên dương.' };
  }
  const trimmedNote = note.trim();
  if (trimmedNote.length > 300) {
    return { error: 'Ghi chú phản hồi không được vượt quá 300 ký tự.' };
  }
  return {
    error: null,
    changeId: parsedId,
    note: trimmedNote.length > 0 ? trimmedNote : undefined,
  };
}

export function validateCancelReason(reason: string): string | null {
  const trimmed = reason.trim();
  if (trimmed.length < 10) {
    return 'Lý do hủy đơn phải có ít nhất 10 ký tự.';
  }
  if (trimmed.length > 500) {
    return 'Lý do hủy đơn không được vượt quá 500 ký tự.';
  }
  return null;
}

function isCompletedStatus(status: ServiceOrderStatus): boolean {
  return status === ServiceOrderStatus.DELIVERED || status === ServiceOrderStatus.CLOSED;
}

export function filterOrdersByTab<T extends { readonly status: ServiceOrderStatus }>(
  orders: readonly T[],
  tab: OrderFilterTab,
): readonly T[] {
  if (tab === 'active') {
    return orders.filter(
      (o) => !isCompletedStatus(o.status) && o.status !== ServiceOrderStatus.CANCELLED,
    );
  }
  if (tab === 'archive') {
    return orders.filter((o) => isCompletedStatus(o.status));
  }
  return orders;
}

export function countOrdersByTab<T extends { readonly status: ServiceOrderStatus }>(
  orders: readonly T[],
  archiveTotal?: number,
): {
  readonly all: number;
  readonly active: number;
  readonly archive: number;
} {
  return {
    all: orders.length,
    active: filterOrdersByTab(orders, 'active').length,
    archive: archiveTotal ?? filterOrdersByTab(orders, 'archive').length,
  };
}

export function flattenPages<T>(pages: readonly PageResponse<T>[] | undefined): readonly T[] {
  if (!pages) {
    return [];
  }
  return pages.flatMap((page) => page.content);
}

function getHighestRecordedStageIndex(
  stageMap: ReadonlyMap<ProcessingStage, OrderStageRecord>,
): number {
  let highest = -1;
  PROCESSING_STAGE_ORDER.forEach((stage, index) => {
    if (stageMap.has(stage)) {
      highest = index;
    }
  });
  return highest;
}

export function buildOrderStageTimeline(
  stages: readonly OrderStageRecord[],
): readonly OrderStageTimelineItem[] {
  const stageMap = new Map<ProcessingStage, OrderStageRecord>();
  for (const record of stages) {
    stageMap.set(record.stage, record);
  }
  const highestIndex = getHighestRecordedStageIndex(stageMap);

  return PROCESSING_STAGE_ORDER.map((stage, index) => {
    const record = stageMap.get(stage);
    return {
      stage,
      label: PROCESSING_STAGE_LABELS[stage],
      isDone: Boolean(record) || index < highestIndex,
      isCurrent: highestIndex >= 0 && index === highestIndex,
      recordedAt: record?.recordedAt ?? null,
      note: record?.note ?? null,
      adminReversion: Boolean(record?.adminReversion),
    };
  });
}

export function computeOrderProgressPct(
  status: ServiceOrderStatus,
  stages: readonly OrderStageRecord[],
): number {
  if (isCompletedStatus(status)) {
    return 100;
  }
  if (status === ServiceOrderStatus.CANCELLED) {
    return 0;
  }
  const stageMap = new Map<ProcessingStage, OrderStageRecord>();
  for (const record of stages) {
    stageMap.set(record.stage, record);
  }
  const highestIndex = getHighestRecordedStageIndex(stageMap);
  if (highestIndex < 0) {
    return 0;
  }
  return Math.round(((highestIndex + 1) / PROCESSING_STAGE_ORDER.length) * 100);
}

const ORDER_ERROR_MAP: Readonly<Record<string, string>> = {
  [ErrorCode.PAYMENT_GATEWAY_NOT_CONFIGURED]:
    'Cổng thanh toán trực tuyến VNPay chưa được cấu hình trên máy chủ.',
  [ErrorCode.PAYMENT_NOT_FOUND]: 'Không tìm thấy giao dịch thanh toán VNPay cho đơn này.',
  [ErrorCode.PAYMENT_INVALID_STATE]: 'Trạng thái thanh toán đã thay đổi hoặc đơn đã được xử lý.',
  [ErrorCode.PAYMENT_ACCESS_DENIED]: 'Bạn không có quyền thao tác với giao dịch thanh toán này.',
  [ErrorCode.ORDER_STATUS_CONFLICT]: 'Trạng thái đơn hàng đã thay đổi. Vui lòng làm mới danh sách.',
  [ErrorCode.ORDER_NOT_FOUND]: 'Không tìm thấy đơn hàng yêu cầu.',
  [ErrorCode.ARCHIVE_ROLL_NOT_FOUND]:
    'Không tìm thấy cuộn phim trong Kho ảnh hoặc đơn chưa giao file scan.',
};

export function mapOrderApiError(error: unknown): string {
  if (isNetworkError(error)) {
    return 'Không thể kết nối tới máy chủ FilmLink. Vui lòng kiểm tra kết nối mạng.';
  }
  if (isSignedUrlExpiredError(error)) {
    return 'Liên kết ảnh đã hết hạn. Vui lòng làm mới để tải lại ảnh.';
  }
  const problem = normalizeProblemDetail(error);
  const mapped = problem.errorCode ? ORDER_ERROR_MAP[problem.errorCode] : undefined;
  if (mapped) {
    return mapped;
  }
  const detail = getErrorMessage(error);
  return detail || 'Không thể tải dữ liệu đơn hàng. Vui lòng thử lại.';
}

export function canPayOrder(status: ServiceOrderStatus): boolean {
  return (
    status === ServiceOrderStatus.AWAITING_PAYMENT || status === ServiceOrderStatus.AWAITING_TOP_UP
  );
}

export function resolvePayableAmountVnd(
  summaryAmountVnd: number,
  status: ServiceOrderStatus,
  detail?: Pick<
    ServiceOrderDetailResponse,
    'outstandingVnd' | 'finalTotalVnd' | 'estimatedTotalVnd'
  >,
): number {
  if (
    status === ServiceOrderStatus.AWAITING_TOP_UP &&
    detail?.outstandingVnd !== null &&
    detail?.outstandingVnd !== undefined &&
    detail.outstandingVnd > 0
  ) {
    return detail.outstandingVnd;
  }
  return detail?.finalTotalVnd ?? detail?.estimatedTotalVnd ?? summaryAmountVnd;
}

export function filterVisibleProgressSteps(
  steps: readonly OrderProgressStepResponse[],
): readonly OrderProgressStepResponse[] {
  return steps.filter((step) => {
    if (step.state === OrderProgressState.SKIPPED) {
      return false;
    }
    if (step.code === OrderProgressStepCode.TOP_UP) {
      return (
        step.state === OrderProgressState.CURRENT ||
        step.state === OrderProgressState.DONE ||
        step.state === OrderProgressState.CANCELLED
      );
    }
    return true;
  });
}

export function extractAdminReversionStages(
  stages: readonly OrderStageRecord[],
): readonly OrderStageRecord[] {
  return stages.filter((stage) => stage.adminReversion === true);
}

export type IndexedProgressRoll = PhotographerOrderProgressRollResponse & {
  readonly rollNumber: number;
  readonly rowKey: string;
};

export type ProgressFilmStripStepState = 'done' | 'current' | 'upcoming' | 'cancelled';

export type ProgressFilmStripStep = {
  readonly key: string;
  readonly label: string;
  readonly state: ProgressFilmStripStepState;
  readonly at: string | null;
  readonly note: string | null;
  readonly overdue: boolean;
  readonly testID: string;
};

function mapProgressStateToFilmStripState(state: OrderProgressState): ProgressFilmStripStepState {
  switch (state) {
    case OrderProgressState.DONE:
      return 'done';
    case OrderProgressState.CURRENT:
      return 'current';
    case OrderProgressState.CANCELLED:
      return 'cancelled';
    default:
      return 'upcoming';
  }
}

function formatProgressStepAt(step: OrderProgressStepResponse): string | null {
  if (step.state === OrderProgressState.DONE && step.at) {
    return formatDateTimeVn(step.at);
  }
  if (step.dueAt) {
    return `Hạn ${formatDateTimeVn(step.dueAt)}`;
  }
  return null;
}

export function buildProgressFilmStripSteps(
  orderId: number,
  steps: readonly OrderProgressStepResponse[],
): readonly ProgressFilmStripStep[] {
  return filterVisibleProgressSteps(steps).map((step) => ({
    key: step.code,
    label: step.label,
    state: mapProgressStateToFilmStripState(step.state),
    at: formatProgressStepAt(step),
    note: step.note,
    overdue: step.overdue,
    testID: `orders.progress.step.${orderId}.${step.code}`,
  }));
}

export function resolveRollPreviewCount(
  rollIndex: number,
  progressRolls?: readonly PhotographerOrderProgressRollResponse[],
): number {
  return progressRolls?.[rollIndex]?.previewCount ?? 0;
}

export function indexProgressRolls(
  orderId: number,
  rolls: readonly PhotographerOrderProgressRollResponse[],
): readonly IndexedProgressRoll[] {
  return rolls.map((roll, idx) => {
    const rollNumber = idx + 1;
    return {
      ...roll,
      rollNumber,
      rowKey: `${orderId}-roll-${rollNumber}-${roll.displayName}`,
    };
  });
}

export function parseOrderIdParam(raw: string | undefined): number | null {
  if (!raw) {
    return null;
  }
  const parsed = Number(raw);
  return Number.isInteger(parsed) && parsed > 0 ? parsed : null;
}

export type OrderActionHint = {
  readonly label: string;
  readonly tone: 'warning' | 'brand' | 'info';
};

export function resolveOrderActionHint(status: ServiceOrderStatus): OrderActionHint | null {
  switch (status) {
    case ServiceOrderStatus.AWAITING_PAYMENT:
      return { label: 'Cần thanh toán', tone: 'warning' };
    case ServiceOrderStatus.AWAITING_TOP_UP:
      return { label: 'Cần thanh toán thêm', tone: 'warning' };
    case ServiceOrderStatus.DELIVERED:
      return { label: 'Xác nhận đã nhận', tone: 'brand' };
    case ServiceOrderStatus.CLOSED:
      return { label: 'Đánh giá Lab', tone: 'info' };
    case ServiceOrderStatus.SUSPENDED:
      return { label: 'Đơn đang tạm dừng', tone: 'warning' };
    default:
      return null;
  }
}

export function formatFileSizeLabel(bytes: number | null | undefined): string {
  return formatFileSize(bytes);
}

export function formatSha256Short(checksum: string | null | undefined): string {
  return shortSha256(checksum, 8, 6);
}

export const MIN_PAY_AT_LAB_DISPUTE_REASON_CHARS = 20;
export const MAX_PAY_AT_LAB_DISPUTE_REASON_CHARS = 2000;

export function validatePayAtLabDisputeReason(reason: string): string | null {
  const trimmed = reason.trim();
  if (trimmed.length < MIN_PAY_AT_LAB_DISPUTE_REASON_CHARS) {
    return `Lý do phản đối phải có ít nhất ${MIN_PAY_AT_LAB_DISPUTE_REASON_CHARS} ký tự.`;
  }
  if (trimmed.length > MAX_PAY_AT_LAB_DISPUTE_REASON_CHARS) {
    return `Lý do phản đối không được vượt quá ${MAX_PAY_AT_LAB_DISPUTE_REASON_CHARS} ký tự.`;
  }
  return null;
}

export function mapPayAtLabApiError(error: unknown): string {
  if (isNetworkError(error)) {
    return 'Không thể kết nối máy chủ. Vui lòng kiểm tra mạng và thử lại.';
  }
  const detail = normalizeProblemDetail(error);
  if (detail.errorCode === ErrorCode.PAY_AT_LAB_NOT_ALLOWED) {
    return 'Bản ghi thu tiền tại Lab hiện không ở trạng thái cho phép xác nhận hoặc phản đối.';
  }
  if (detail.errorCode === ErrorCode.ORDER_PAY_AT_LAB_NOT_CONFIRMED) {
    return 'Vui lòng xác nhận bản ghi thu tiền tại Lab trước khi hoàn tất đơn hàng.';
  }
  if (detail.errorCode === ErrorCode.ORDER_NOT_FOUND || detail.status === 404) {
    return 'Không tìm thấy đơn hàng hoặc bạn không có quyền thao tác.';
  }
  if (detail.errorCode === ErrorCode.VALIDATION_ERROR) {
    return 'Lý do phản đối chưa hợp lệ. Vui lòng nhập từ 20 đến 2000 ký tự.';
  }
  return getErrorMessage(error, 'Không thể cập nhật trạng thái thanh toán tại Lab.');
}

export function getPayAtLabConfirmationMeta(status: PayAtLabConfirmationStatus): {
  readonly label: string;
  readonly tone: 'warning' | 'success' | 'danger';
} {
  if (status === 'CONFIRMED') {
    return { label: 'Đã xác nhận', tone: 'success' };
  }
  if (status === 'DISPUTED') {
    return { label: 'Đang tranh chấp', tone: 'danger' };
  }
  return { label: 'Chờ bạn xác nhận', tone: 'warning' };
}

export function getShipmentStatusBadgeTone(
  status: ShipmentStatus,
): 'success' | 'warning' | 'danger' | 'info' | 'neutral' {
  switch (status) {
    case ShipmentStatus.DELIVERED:
      return 'success';
    case ShipmentStatus.IN_TRANSIT:
    case ShipmentStatus.PICKING_UP:
      return 'info';
    case ShipmentStatus.FAILED:
    case ShipmentStatus.LOST:
      return 'danger';
    case ShipmentStatus.RETURNED:
      return 'warning';
    default:
      return 'neutral';
  }
}

export type LegacyOrderSummary = ServiceOrder;
