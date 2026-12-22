import { ServiceOrderStatus } from '@/shared/domain';
import type { NegativePreviewStatus } from './contracts/negative-preview';
import { filmLinkQueryKeys } from './query-keys';

export const ACTIVE_ORDER_LIST_POLL_MS = 60_000;
export const PAYMENT_PENDING_ORDER_LIST_POLL_MS = 30_000;
export const PAYMENT_PENDING_ORDER_POLL_MS = 10_000;
export const ACTIVE_ORDER_DETAIL_POLL_MS = 20_000;
export const PAYMENT_SETTLEMENT_POLL_MS = 5_000;
export const PAYMENT_SETTLEMENT_MAX_MS = 120_000;
export const NEGATIVE_PREVIEW_POLL_MS = 4_000;
export const ACCOUNT_FOREGROUND_SYNC_MIN_GAP_MS = 60_000;

const TERMINAL_ORDER_STATUSES: ReadonlySet<ServiceOrderStatus> = new Set([
  ServiceOrderStatus.CLOSED,
  ServiceOrderStatus.CANCELLED,
  ServiceOrderStatus.SUSPENDED,
]);

const PAYMENT_PENDING_ORDER_STATUSES: ReadonlySet<ServiceOrderStatus> = new Set([
  ServiceOrderStatus.AWAITING_PAYMENT,
  ServiceOrderStatus.AWAITING_TOP_UP,
]);

const ACTIVE_LAB_ORDER_STATUSES: ReadonlySet<ServiceOrderStatus> = new Set([
  ServiceOrderStatus.AWAITING_LAB_CONFIRMATION,
  ServiceOrderStatus.AWAITING_FILM,
  ServiceOrderStatus.AWAITING_MACHINE_ASSIGNMENT,
  ServiceOrderStatus.IN_PROCESSING,
  ServiceOrderStatus.READY_FOR_HANDOVER,
]);

const ACTIVE_NEGATIVE_PREVIEW_STATUSES: ReadonlySet<NegativePreviewStatus> = new Set([
  'ANALYZING',
  'GENERATING',
]);

export function isTerminalServiceOrderStatus(status: ServiceOrderStatus): boolean {
  return TERMINAL_ORDER_STATUSES.has(status);
}

export function isPaymentPendingOrderStatus(status: ServiceOrderStatus): boolean {
  return PAYMENT_PENDING_ORDER_STATUSES.has(status);
}

export function isLiveSyncOrderStatus(status: ServiceOrderStatus): boolean {
  return PAYMENT_PENDING_ORDER_STATUSES.has(status) || ACTIVE_LAB_ORDER_STATUSES.has(status);
}

export function getOrderListRefetchInterval(
  orders: readonly { readonly status: ServiceOrderStatus }[] | undefined,
): number | false {
  if (!orders || orders.length === 0) {
    return false;
  }
  let hasActiveLabOrder = false;
  for (const order of orders) {
    if (isPaymentPendingOrderStatus(order.status)) {
      return PAYMENT_PENDING_ORDER_LIST_POLL_MS;
    }
    if (ACTIVE_LAB_ORDER_STATUSES.has(order.status)) {
      hasActiveLabOrder = true;
    }
  }
  return hasActiveLabOrder ? ACTIVE_ORDER_LIST_POLL_MS : false;
}

export function getOrderDetailRefetchInterval(
  status: ServiceOrderStatus | undefined,
): number | false {
  if (!status || isTerminalServiceOrderStatus(status)) {
    return false;
  }
  if (isPaymentPendingOrderStatus(status)) {
    return PAYMENT_PENDING_ORDER_POLL_MS;
  }
  if (ACTIVE_LAB_ORDER_STATUSES.has(status)) {
    return ACTIVE_ORDER_DETAIL_POLL_MS;
  }
  return false;
}

export function getPaymentSettlementRefetchInterval(
  isAwaitingPayment: boolean,
  elapsedMs: number,
): number | false {
  if (!isAwaitingPayment || !Number.isFinite(elapsedMs) || elapsedMs < 0) {
    return false;
  }
  return elapsedMs < PAYMENT_SETTLEMENT_MAX_MS ? PAYMENT_SETTLEMENT_POLL_MS : false;
}

export function resolveOrderDetailPollInterval({
  status,
  settlementStartedAtMs,
  nowMs = Date.now(),
}: {
  readonly status: ServiceOrderStatus | undefined;
  readonly settlementStartedAtMs: number | null;
  readonly nowMs?: number;
}): number | false {
  if (!status) {
    return false;
  }
  if (settlementStartedAtMs !== null && isPaymentPendingOrderStatus(status)) {
    const burst = getPaymentSettlementRefetchInterval(true, nowMs - settlementStartedAtMs);
    if (burst !== false) {
      return burst;
    }
  }
  return getOrderDetailRefetchInterval(status);
}

export function getNegativePreviewRefetchInterval(
  status: NegativePreviewStatus | undefined,
): number | false {
  if (!status || !ACTIVE_NEGATIVE_PREVIEW_STATUSES.has(status)) {
    return false;
  }
  return NEGATIVE_PREVIEW_POLL_MS;
}

export type RealtimeEvent =
  | { readonly type: 'ORDER_UPDATED'; readonly orderId: number }
  | {
      readonly type: 'PAYMENT_SETTLED';
      readonly orderId: number | null;
      readonly transactionCode?: string | null;
    }
  | { readonly type: 'ARCHIVE_READY'; readonly archiveRollId?: number | null }
  | { readonly type: 'ACCOUNT_UPDATED' }
  | { readonly type: 'NOTIFICATION_RECEIVED' };

export function getRealtimeInvalidationKeys(event: RealtimeEvent): readonly (readonly unknown[])[] {
  if (event.type === 'ORDER_UPDATED') {
    return [filmLinkQueryKeys.orders.all, filmLinkQueryKeys.orders.detail(event.orderId)];
  }
  if (event.type === 'PAYMENT_SETTLED') {
    const keys: (readonly unknown[])[] = [filmLinkQueryKeys.orders.all];
    if (event.orderId !== null) {
      keys.push(
        filmLinkQueryKeys.orders.detail(event.orderId),
        filmLinkQueryKeys.payments.byOrder(event.orderId),
      );
    } else {
      keys.push(filmLinkQueryKeys.payments.all, filmLinkQueryKeys.marketplace.all);
    }
    if (event.transactionCode) {
      keys.push(filmLinkQueryKeys.payments.byCode(event.transactionCode));
    }
    return keys;
  }
  if (event.type === 'ARCHIVE_READY') {
    const keys: (readonly unknown[])[] = [
      filmLinkQueryKeys.archive.all,
      filmLinkQueryKeys.orders.all,
    ];
    if (event.archiveRollId) {
      keys.push(filmLinkQueryKeys.archive.roll(event.archiveRollId));
    }
    return keys;
  }
  if (event.type === 'ACCOUNT_UPDATED') {
    return [filmLinkQueryKeys.accounts.me()];
  }
  return [filmLinkQueryKeys.notifications.all];
}
