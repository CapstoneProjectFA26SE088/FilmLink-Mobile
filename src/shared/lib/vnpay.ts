export type VnpayPaymentCandidate = {
  readonly method: string;
  readonly status: string;
  readonly paymentUrl: string | null;
  readonly paymentUrlExpiresAt: string | null;
  readonly createdAt: string;
};

const PAYMENT_URL_EXPIRY_BUFFER_MS = 30_000;

export const VNPAY_RESPONSE_CODE_MESSAGES: Readonly<Record<string, string>> = {
  '00': 'Giao dịch VNPay thành công.',
  '07': 'Giao dịch bị nghi ngờ gian lận.',
  '09': 'Thẻ hoặc tài khoản chưa đăng ký Internet Banking.',
  '10': 'Xác thực thông tin thẻ hoặc tài khoản quá số lần quy định.',
  '11': 'Đã hết thời gian chờ thanh toán VNPay. Vui lòng thử lại.',
  '12': 'Thẻ hoặc tài khoản thanh toán đang bị khóa.',
  '13': 'Mã xác thực OTP VNPay không chính xác.',
  '24': 'Bạn đã hủy giao dịch thanh toán trên cổng VNPay.',
  '51': 'Tài khoản không đủ số dư để thực hiện giao dịch.',
  '65': 'Tài khoản đã vượt quá hạn mức giao dịch trong ngày.',
  '75': 'Ngân hàng thanh toán đang bảo trì.',
  '79': 'Nhập sai mật khẩu thanh toán quá số lần quy định.',
  '97': 'Chữ ký xác thực từ cổng VNPay không hợp lệ.',
  '99': 'Giao dịch không thành công. Vui lòng thử lại.',
};

export function describeVnpayResponseCode(code: string | null | undefined): string {
  const normalized = (code ?? '').trim();
  if (!normalized) {
    return VNPAY_RESPONSE_CODE_MESSAGES['99'] ?? 'Giao dịch không thành công.';
  }
  return (
    VNPAY_RESPONSE_CODE_MESSAGES[normalized] ??
    `Giao dịch VNPay chưa hoàn tất (mã phản hồi ${normalized}).`
  );
}

function readSearchParams(rawUrl: string): URLSearchParams | null {
  const queryIndex = rawUrl.indexOf('?');
  if (queryIndex < 0) {
    return null;
  }
  const hashIndex = rawUrl.indexOf('#', queryIndex);
  const rawQuery =
    hashIndex >= 0 ? rawUrl.slice(queryIndex + 1, hashIndex) : rawUrl.slice(queryIndex + 1);
  if (!rawQuery) {
    return null;
  }
  return new URLSearchParams(rawQuery);
}

export function isVnpayReturnUrl(rawUrl: string): boolean {
  const trimmed = rawUrl.trim();
  if (!trimmed) {
    return false;
  }
  const normalizedPath = trimmed.split('?')[0]?.toLowerCase() ?? '';
  if (normalizedPath.includes('/payments/vnpay/return')) {
    return true;
  }
  const params = readSearchParams(trimmed);
  if (!params) {
    return false;
  }
  return params.has('vnp_ResponseCode') && params.has('vnp_TxnRef');
}

export function extractVnpayReturnParams(rawUrl: string): Record<string, string> {
  const params = readSearchParams(rawUrl.trim());
  if (!params) {
    return {};
  }
  const result: Record<string, string> = {};
  for (const [key, value] of params.entries()) {
    result[key] = value;
  }
  return result;
}

function isUsableVnpayPayment(payment: VnpayPaymentCandidate, nowMs: number): boolean {
  if (payment.method !== 'VNPAY' || payment.status !== 'PENDING' || !payment.paymentUrl) {
    return false;
  }
  if (!payment.paymentUrlExpiresAt) {
    return true;
  }
  const expiresMs = Date.parse(payment.paymentUrlExpiresAt);
  return Number.isNaN(expiresMs) || expiresMs > nowMs + PAYMENT_URL_EXPIRY_BUFFER_MS;
}

export function selectActiveOrderPaymentUrl(
  payments: readonly VnpayPaymentCandidate[] | undefined | null,
  nowMs: number = Date.now(),
): string | null {
  if (!payments || payments.length === 0) {
    return null;
  }
  const candidates = payments
    .filter((payment) => isUsableVnpayPayment(payment, nowMs))
    .sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt));
  return candidates[0]?.paymentUrl ?? null;
}

export function extractEmbeddedOrderPaymentUrl(
  payment: unknown,
  nowMs: number = Date.now(),
): string | null {
  if (!payment || typeof payment !== 'object') {
    return null;
  }
  const record = payment as Record<string, unknown>;
  const paymentUrl = typeof record.paymentUrl === 'string' ? record.paymentUrl.trim() : '';
  if (!paymentUrl) {
    return null;
  }
  const status = typeof record.status === 'string' ? record.status : 'PENDING';
  if (status !== 'PENDING') {
    return null;
  }
  const expiresAt =
    typeof record.paymentUrlExpiresAt === 'string' ? record.paymentUrlExpiresAt : null;
  if (!expiresAt) {
    return paymentUrl;
  }
  const expiresMs = Date.parse(expiresAt);
  return Number.isNaN(expiresMs) || expiresMs > nowMs + PAYMENT_URL_EXPIRY_BUFFER_MS
    ? paymentUrl
    : null;
}
