import { ErrorCode } from '../enums';

export type TransactionPeriodPreset = 'ALL' | 'LAST_30_DAYS' | 'LAST_90_DAYS' | 'THIS_YEAR';

export const TRANSACTION_PERIOD_OPTIONS: readonly {
  readonly value: TransactionPeriodPreset;
  readonly label: string;
}[] = [
  { value: 'ALL', label: 'Tất cả' },
  { value: 'LAST_30_DAYS', label: '30 ngày' },
  { value: 'LAST_90_DAYS', label: '90 ngày' },
  { value: 'THIS_YEAR', label: 'Năm nay' },
];

const VIETNAM_OFFSET_MS = 7 * 60 * 60 * 1000;
const DAY_MS = 24 * 60 * 60 * 1000;

function formatLocalDateInVietnam(date: Date): string {
  const vnTime = new Date(date.getTime() + VIETNAM_OFFSET_MS);
  const year = vnTime.getUTCFullYear();
  const month = String(vnTime.getUTCMonth() + 1).padStart(2, '0');
  const day = String(vnTime.getUTCDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function resolveTransactionDateRange(
  preset: TransactionPeriodPreset,
  now: Date = new Date(),
): { readonly from?: string; readonly to?: string } {
  if (preset === 'ALL') {
    return {};
  }
  const to = formatLocalDateInVietnam(now);
  if (preset === 'LAST_30_DAYS') {
    return { from: formatLocalDateInVietnam(new Date(now.getTime() - 29 * DAY_MS)), to };
  }
  if (preset === 'LAST_90_DAYS') {
    return { from: formatLocalDateInVietnam(new Date(now.getTime() - 89 * DAY_MS)), to };
  }
  const vnYear = new Date(now.getTime() + VIETNAM_OFFSET_MS).getUTCFullYear();
  return { from: `${vnYear}-01-01`, to };
}

export function getTransactionStatusMeta(status: string): {
  readonly label: string;
  readonly tone: 'success' | 'warning' | 'danger' | 'neutral' | 'info';
} {
  switch (status) {
    case 'SUCCEEDED':
      return { label: 'Thành công', tone: 'success' };
    case 'PENDING':
      return { label: 'Đang chờ', tone: 'warning' };
    case 'AWAITING_MANUAL':
      return { label: 'Chờ đối soát', tone: 'info' };
    case 'FAILED':
      return { label: 'Thất bại', tone: 'danger' };
    case 'EXPIRED':
      return { label: 'Hết hạn', tone: 'neutral' };
    case 'CANCELLED':
      return { label: 'Đã hủy', tone: 'neutral' };
    default:
      return { label: status, tone: 'neutral' };
  }
}

type ProblemLike = {
  readonly errorCode?: string;
  readonly detail?: string;
  readonly status?: number;
};

function extractProblemFields(error: unknown): ProblemLike {
  if (error && typeof error === 'object' && 'problem' in error) {
    const wrapped = (error as { readonly problem?: unknown }).problem;
    if (wrapped && typeof wrapped === 'object') {
      return wrapped as ProblemLike;
    }
  }
  if (error && typeof error === 'object') {
    return error as ProblemLike;
  }
  return {};
}

export function mapTransactionApiError(error: unknown): string {
  const problem = extractProblemFields(error);
  if (problem.errorCode === 'NETWORK_ERROR' || problem.status === 0) {
    return 'Không thể kết nối tới máy chủ FilmLink. Vui lòng kiểm tra kết nối mạng.';
  }
  if (problem.errorCode === ErrorCode.VALIDATION_ERROR) {
    return 'Khoảng thời gian hoặc bộ lọc giao dịch chưa hợp lệ. Vui lòng kiểm tra lại.';
  }
  if (problem.status === 401) {
    return 'Phiên đăng nhập đã hết hạn. Vui lòng đăng nhập lại.';
  }
  if (typeof problem.detail === 'string' && problem.detail.trim().length > 0) {
    return problem.detail;
  }
  if (error instanceof Error && error.message.trim().length > 0) {
    return error.message;
  }
  return 'Không thể tải lịch sử giao dịch. Vui lòng thử lại.';
}
