import { formatDateVn, formatVnd } from '@/shared/lib';
import {
  HandoverMethod,
  PaymentMethod,
  PROCESSING_STAGE_LABELS,
  PROCESSING_STAGE_ORDER,
  ProcessingStage,
  ServiceOrderStatus,
} from './enums';

export type OrderJourneyStepState = 'done' | 'current' | 'upcoming';

export type OrderJourneyStep = {
  readonly key: string;
  readonly label: string;
  readonly state: OrderJourneyStepState;
  readonly at?: string | null;
};

export type OrderJourneyStageLike = {
  readonly stage: ProcessingStage;
  readonly recordedAt: string;
  readonly note: string | null;
};

export type OrderJourneyInput = {
  readonly status: ServiceOrderStatus;
  readonly paymentMethod?: PaymentMethod;
  readonly stages?: readonly OrderJourneyStageLike[];
  readonly createdAt?: string | null;
  readonly acceptedAt?: string | null;
  readonly deliveredAt?: string | null;
};

export type OrderHeadlineInput = {
  readonly status: ServiceOrderStatus;
  readonly expectedReturnAt: string | null;
  readonly promisedReturnAt: string | null;
  readonly filmHandoverMethod?: HandoverMethod;
  readonly outstandingVnd?: number | null;
  readonly keepNegativesAtLab?: boolean;
  readonly filmReturnPending?: boolean;
  readonly stages?: readonly OrderJourneyStageLike[];
};

export type OrderHeadlineResult = {
  readonly title: string;
  readonly detail: string;
  readonly isOverdue: boolean;
  readonly isActionRequired: boolean;
};

export type OrderHeadlineOptions = {
  readonly hasPendingScheduleChange?: boolean;
  readonly now?: number;
};

type JourneyStepDef = {
  readonly key: string;
  readonly label: string;
  readonly stage?: ProcessingStage;
};

const STAGE_TO_OFFSET: Readonly<Partial<Record<ProcessingStage, number>>> = {
  [ProcessingStage.RECEIVED]: 2,
  [ProcessingStage.DEVELOPING]: 3,
  [ProcessingStage.WASHING]: 3,
  [ProcessingStage.DRYING]: 3,
  [ProcessingStage.SCANNING]: 4,
  [ProcessingStage.QC]: 5,
};

const STATUS_TO_OFFSET: Readonly<Partial<Record<ServiceOrderStatus, number>>> = {
  [ServiceOrderStatus.AWAITING_LAB_CONFIRMATION]: 1,
  [ServiceOrderStatus.AWAITING_FILM]: 2,
  [ServiceOrderStatus.AWAITING_MACHINE_ASSIGNMENT]: 2,
  [ServiceOrderStatus.READY_FOR_HANDOVER]: 6,
  [ServiceOrderStatus.DELIVERED]: 7,
  [ServiceOrderStatus.CLOSED]: 7,
};

export function isOrderHalted(status: ServiceOrderStatus): boolean {
  return status === ServiceOrderStatus.CANCELLED || status === ServiceOrderStatus.SUSPENDED;
}

function isTerminalStatus(status: ServiceOrderStatus): boolean {
  return (
    status === ServiceOrderStatus.DELIVERED ||
    status === ServiceOrderStatus.CLOSED ||
    status === ServiceOrderStatus.CANCELLED
  );
}

function extractStageInfo(stages: readonly OrderJourneyStageLike[] | undefined): {
  readonly stageDates: ReadonlyMap<ProcessingStage, string>;
  readonly highestStage: ProcessingStage | null;
} {
  const stageDates = new Map<ProcessingStage, string>();
  let highestStage: ProcessingStage | null = null;
  let highestIdx = -1;
  for (const record of stages ?? []) {
    stageDates.set(record.stage, record.recordedAt);
    const idx = PROCESSING_STAGE_ORDER.indexOf(record.stage);
    if (idx > highestIdx) {
      highestIdx = idx;
      highestStage = record.stage;
    }
  }
  return { stageDates, highestStage };
}

function resolveCurrentJourneyIndex(
  status: ServiceOrderStatus,
  hasPaymentStep: boolean,
  highestStage: ProcessingStage | null,
): number {
  if (status === ServiceOrderStatus.AWAITING_PAYMENT) {
    return hasPaymentStep ? 1 : 0;
  }
  const offset = hasPaymentStep ? 1 : 0;
  const fixed = STATUS_TO_OFFSET[status];
  if (fixed !== undefined) {
    return fixed + offset;
  }
  const stageOffset = highestStage ? STAGE_TO_OFFSET[highestStage] : undefined;
  if (
    status === ServiceOrderStatus.IN_PROCESSING ||
    status === ServiceOrderStatus.AWAITING_TOP_UP
  ) {
    return (stageOffset ?? 3) + offset;
  }
  return stageOffset !== undefined ? stageOffset + offset : 1;
}

function pickStepTimestamp(
  def: JourneyStepDef,
  order: OrderJourneyInput,
  stageDates: ReadonlyMap<ProcessingStage, string>,
): string | null {
  if (def.key === 'placed') {
    return order.createdAt ?? null;
  }
  if (def.key === 'lab_confirm') {
    return order.acceptedAt ?? null;
  }
  if (def.key === 'deliver') {
    return order.deliveredAt ?? null;
  }
  return def.stage ? (stageDates.get(def.stage) ?? null) : null;
}

function resolveStepState(
  isCompleted: boolean,
  index: number,
  currentIdx: number,
): OrderJourneyStepState {
  if (isCompleted || index < currentIdx) {
    return 'done';
  }
  return index === currentIdx ? 'current' : 'upcoming';
}

export function buildOrderJourney(order: OrderJourneyInput): readonly OrderJourneyStep[] {
  const hasPaymentStep =
    order.paymentMethod === PaymentMethod.ONLINE ||
    order.status === ServiceOrderStatus.AWAITING_PAYMENT;
  const defs: readonly JourneyStepDef[] = [
    { key: 'placed', label: 'Đặt đơn' },
    ...(hasPaymentStep ? [{ key: 'payment', label: 'Thanh toán' }] : []),
    { key: 'lab_confirm', label: 'Lab xác nhận' },
    { key: 'receive', label: 'Nhận phim', stage: ProcessingStage.RECEIVED },
    { key: 'develop', label: 'Tráng phim', stage: ProcessingStage.DEVELOPING },
    { key: 'scan', label: 'Scan', stage: ProcessingStage.SCANNING },
    { key: 'qc', label: 'Kiểm tra', stage: ProcessingStage.QC },
    { key: 'deliver', label: 'Trả phim' },
  ];

  const { stageDates, highestStage } = extractStageInfo(order.stages);
  const isCompleted =
    order.status === ServiceOrderStatus.DELIVERED || order.status === ServiceOrderStatus.CLOSED;
  const currentIdx = Math.min(
    resolveCurrentJourneyIndex(order.status, hasPaymentStep, highestStage),
    defs.length - 1,
  );

  return defs.map((def, index) => {
    const rawAt = pickStepTimestamp(def, order, stageDates);
    return {
      key: def.key,
      label: def.label,
      state: resolveStepState(isCompleted, index, currentIdx),
      at: rawAt ? formatDateVn(rawAt) : null,
    };
  });
}

function resolveHandoverInstruction(method: HandoverMethod | undefined): string {
  if (method === HandoverMethod.PICKUP) {
    return 'Shipper sẽ đến lấy phim theo khung giờ đã hẹn.';
  }
  if (method === HandoverMethod.PARCEL_SHIPPING) {
    return 'Gửi bưu kiện cuộn phim kèm mã đơn tới Phòng Lab.';
  }
  return 'Mang cuộn phim tới Phòng Lab để bắt đầu xử lý.';
}

type HeadlineBase = Omit<OrderHeadlineResult, 'isOverdue'>;

function buildActiveStatusHeadline(order: OrderHeadlineInput): HeadlineBase {
  const outstanding = order.outstandingVnd ?? 0;
  const latestStage =
    order.stages && order.stages.length > 0 ? order.stages[order.stages.length - 1] : null;
  const table: Readonly<Partial<Record<ServiceOrderStatus, HeadlineBase>>> = {
    [ServiceOrderStatus.AWAITING_PAYMENT]: {
      title: 'Chờ thanh toán để Lab xử lý',
      detail: 'Hoàn tất thanh toán VNPay để đơn hàng được chuyển sang Phòng Lab xác nhận.',
      isActionRequired: true,
    },
    [ServiceOrderStatus.AWAITING_TOP_UP]: {
      title: 'Cần thanh toán bổ sung chênh lệch',
      detail:
        outstanding > 0
          ? `Phát sinh thêm ${formatVnd(outstanding)} sau kiểm đếm. Thanh toán để Lab tiếp tục.`
          : 'Có chênh lệch chi phí sau kiểm đếm. Vui lòng thanh toán phần bổ sung.',
      isActionRequired: true,
    },
    [ServiceOrderStatus.AWAITING_LAB_CONFIRMATION]: {
      title: 'Đang chờ Phòng Lab xác nhận',
      detail: 'Lab sẽ kiểm tra lịch máy và xác nhận thời gian hẹn trả sớm nhất.',
      isActionRequired: false,
    },
    [ServiceOrderStatus.AWAITING_FILM]: {
      title: 'Chờ bàn giao cuộn phim tới Lab',
      detail: resolveHandoverInstruction(order.filmHandoverMethod),
      isActionRequired: true,
    },
    [ServiceOrderStatus.AWAITING_MACHINE_ASSIGNMENT]: {
      title: 'Lab đã nhận phim · Chờ xếp lịch máy',
      detail: 'Cuộn phim đã an toàn tại Lab và đang chờ vào lô tráng tiếp theo.',
      isActionRequired: false,
    },
    [ServiceOrderStatus.IN_PROCESSING]: {
      title: latestStage
        ? PROCESSING_STAGE_LABELS[latestStage.stage]
        : 'Lab đang tráng & scan phim',
      detail: latestStage?.note ?? 'Phòng Lab đang thực hiện các bước xử lý cho cuộn phim của bạn.',
      isActionRequired: false,
    },
  };
  return (
    table[order.status] ?? {
      title: 'Đơn hàng đang tạm hoãn xử lý',
      detail: 'Phòng Lab đang tạm dừng xử lý đơn này. Vui lòng theo dõi cập nhật mới nhất.',
      isActionRequired: false,
    }
  );
}

function buildFinalStatusHeadline(order: OrderHeadlineInput): HeadlineBase | null {
  if (order.status === ServiceOrderStatus.READY_FOR_HANDOVER) {
    return {
      title: 'Ảnh đã sẵn sàng · Chờ nhận phim/file',
      detail: order.keepNegativesAtLab
        ? 'Bạn đã chọn để Lab lưu giữ âm bản vật lý. File scan sẽ được giao qua Lưu trữ số.'
        : 'Phòng Lab đã hoàn tất xử lý và sẵn sàng bàn giao phim cùng file scan.',
      isActionRequired: false,
    };
  }
  if (order.status === ServiceOrderStatus.DELIVERED) {
    return {
      title: 'Đã giao file · Hãy xác nhận đã nhận phim',
      detail: 'Kiểm tra ảnh trong Lưu trữ số và nhấn xác nhận để hoàn tất đơn hàng.',
      isActionRequired: true,
    };
  }
  if (order.status === ServiceOrderStatus.CLOSED) {
    return {
      title: 'Đơn hàng đã hoàn tất trọn vẹn',
      detail: order.keepNegativesAtLab
        ? 'Âm bản đang được Lab lưu giữ. File scan được bảo toàn trong Lưu trữ số.'
        : 'File scan đã được lưu trữ trọn đời trong Lưu trữ số của bạn.',
      isActionRequired: false,
    };
  }
  if (order.status === ServiceOrderStatus.CANCELLED) {
    return {
      title: order.filmReturnPending ? 'Đã hủy · Đang chờ trả phim về' : 'Đơn hàng đã hủy',
      detail: order.filmReturnPending
        ? 'Phòng Lab đang giữ phim vật lý và chờ bàn giao trả lại cho bạn.'
        : 'Đơn hàng này đã dừng xử lý.',
      isActionRequired: Boolean(order.filmReturnPending),
    };
  }
  return null;
}

export function buildOrderHeadline(
  order: OrderHeadlineInput,
  options?: OrderHeadlineOptions,
): OrderHeadlineResult {
  const now = options?.now ?? Date.now();
  const returnAt = order.promisedReturnAt ?? order.expectedReturnAt;
  const returnMs = returnAt ? Date.parse(returnAt) : Number.NaN;
  const isOverdue = !isTerminalStatus(order.status) && Number.isFinite(returnMs) && returnMs < now;

  if (options?.hasPendingScheduleChange && !isTerminalStatus(order.status)) {
    return {
      title: 'Phòng Lab đề xuất dời lịch hẹn trả',
      detail: 'Vui lòng phản hồi chọn chờ tiếp tục hoặc hủy đơn để Lab cập nhật tiến độ.',
      isOverdue,
      isActionRequired: true,
    };
  }

  const base = buildFinalStatusHeadline(order) ?? buildActiveStatusHeadline(order);
  if (!isOverdue) {
    return { ...base, isOverdue: false };
  }
  const returnLabel = returnAt ? formatDateVn(returnAt) : '';
  return {
    ...base,
    detail: returnLabel
      ? `Quá hạn hẹn trả (${returnLabel}). ${base.detail}`
      : `Quá hạn hẹn trả. ${base.detail}`,
    isOverdue: true,
    isActionRequired: true,
  };
}
