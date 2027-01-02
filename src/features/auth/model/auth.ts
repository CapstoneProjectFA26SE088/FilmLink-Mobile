import type { AuthSession, UserAccountResponse } from '@/shared/api';
import {
  AccountStatus,
  ErrorCode,
  OTP_MAX_ATTEMPTS,
  Role,
  type UserAccount,
  validatePasswordComplexity,
} from '@/shared/domain';
import {
  formatDateTimeVn,
  getErrorMessage,
  isNetworkError,
  normalizeProblemDetail,
  type ProblemDetail,
} from '@/shared/lib';

export const OTP_EXPIRY_SECONDS = 300;
export const LOCKOUT_DEFAULT_SECONDS = 900;

export type AuthErrorKind =
  | 'network'
  | 'invalid_credentials'
  | 'unverified'
  | 'locked_permanent'
  | 'locked_temporary'
  | 'suspended'
  | 'duplicate_email'
  | 'registration_rejected'
  | 'otp_invalid'
  | 'otp_resend_fast'
  | 'otp_resend_limit'
  | 'invalid_token'
  | 'password_same'
  | 'old_password_invalid'
  | 'validation'
  | 'generic';

export type AuthErrorField =
  | 'email'
  | 'password'
  | 'phoneNumber'
  | 'fullName'
  | 'otp'
  | 'newPassword';

export type AuthMappedError = {
  readonly kind: AuthErrorKind;
  readonly message: string;
  readonly field?: AuthErrorField;
  readonly retryAfterSeconds?: number;
  readonly showLoginRecovery?: boolean;
};

const AUTH_ERROR_MAP: Readonly<Partial<Record<string, AuthMappedError>>> = {
  [ErrorCode.ACCOUNT_INVALID_CREDENTIALS]: {
    kind: 'invalid_credentials',
    message: 'Email hoặc mật khẩu không chính xác.',
  },
  [ErrorCode.ACCOUNT_NOT_VERIFIED]: {
    kind: 'unverified',
    message: 'Tài khoản chưa được xác thực qua email. Vui lòng xác thực mã OTP để tiếp tục.',
  },
  [ErrorCode.ACCOUNT_EMAIL_ALREADY_EXISTS]: {
    kind: 'duplicate_email',
    field: 'email',
    message: 'Địa chỉ email này đã được đăng ký. Bạn có thể đăng nhập ngay.',
    showLoginRecovery: true,
  },
  [ErrorCode.ACCOUNT_REGISTRATION_REJECTED]: {
    kind: 'registration_rejected',
    message:
      'Không thể hoàn tất đăng ký với thông tin này. Vui lòng kiểm tra lại hoặc thử đăng nhập nếu bạn đã có tài khoản.',
  },
  [ErrorCode.ACCOUNT_OTP_INVALID]: {
    kind: 'otp_invalid',
    field: 'otp',
    message: 'Mã OTP không chính xác, đã hết hạn hoặc đã quá số lần thử.',
  },
  [ErrorCode.ACCOUNT_OTP_RESEND_TOO_FAST]: {
    kind: 'otp_resend_fast',
    message: 'Vui lòng đợi 60 giây trước khi gửi lại mã OTP.',
  },
  [ErrorCode.ACCOUNT_OTP_RESEND_LIMIT_EXCEEDED]: {
    kind: 'otp_resend_limit',
    message: 'Bạn đã vượt quá giới hạn 3 lần gửi lại mã trong 15 phút.',
  },
  [ErrorCode.ACCOUNT_INVALID_TOKEN]: {
    kind: 'invalid_token',
    message: 'Phiên đặt lại mật khẩu không hợp lệ hoặc đã hết hạn. Vui lòng yêu cầu mã OTP mới.',
  },
  [ErrorCode.ACCOUNT_NEW_PASSWORD_SAME_AS_OLD]: {
    kind: 'password_same',
    field: 'newPassword',
    message: 'Mật khẩu mới không được trùng với mật khẩu hiện tại.',
  },
  [ErrorCode.ACCOUNT_OLD_PASSWORD_INVALID]: {
    kind: 'old_password_invalid',
    field: 'password',
    message: 'Mật khẩu hiện tại không chính xác.',
  },
};

export function formatCountdownMmSs(totalSeconds: number): string {
  const safe = Math.max(0, Math.floor(totalSeconds));
  const mm = String(Math.floor(safe / 60)).padStart(2, '0');
  const ss = String(safe % 60).padStart(2, '0');
  return `${mm}:${ss}`;
}

export function formatRemainingOtpAttemptsMessage(
  attempts: number,
  maxAttempts: number = OTP_MAX_ATTEMPTS,
): string {
  const remaining = Math.max(0, maxAttempts - attempts);
  if (remaining <= 0) {
    return 'Đã vượt quá số lần thử OTP tối đa. Vui lòng yêu cầu mã mới.';
  }
  return `Mã OTP không chính xác hoặc đã hết hạn. Còn ${remaining} lần thử.`;
}

export function resolveLoginRole(email: string, selectedRole?: Role): Role {
  if (selectedRole) {
    return selectedRole;
  }
  return email.toLowerCase().includes('expert') ? Role.PHOTOGRAPHY_EXPERT : Role.PHOTOGRAPHER;
}

export function userAccountFromResponse(res: UserAccountResponse): UserAccount {
  return {
    id: String(res.id),
    email: res.email,
    fullName: res.fullName,
    phoneNumber: res.phoneNumber ?? undefined,
    role: res.role,
    status: res.status,
    ...(res.avatarUrl ? { avatarUrl: res.avatarUrl } : {}),
    ...(res.mustChangePassword !== undefined ? { mustChangePassword: res.mustChangePassword } : {}),
    joinedAt: res.createdAt,
  };
}

export function userAccountFromSession(session: AuthSession): UserAccount {
  return {
    id: String(session.accountId),
    email: session.email,
    fullName: session.email,
    role: session.role,
    status: AccountStatus.ACTIVE,
    ...(session.mustChangePassword !== undefined
      ? { mustChangePassword: session.mustChangePassword }
      : {}),
    joinedAt: session.accessTokenExpiresAt,
  };
}

export function validateResetPasswordInput(
  newPassword: string,
  confirmPassword: string,
): string | null {
  if (newPassword !== confirmPassword) {
    return 'Mật khẩu xác nhận không khớp với mật khẩu mới.';
  }
  return validatePasswordComplexity(newPassword);
}

function mapAccountRestrictionError(problem: ProblemDetail): AuthMappedError | null {
  if (problem.errorCode === ErrorCode.ACCOUNT_LOCKED) {
    return {
      kind: 'locked_permanent',
      message: problem.lockReason
        ? `Tài khoản của bạn đã bị khóa bởi Quản trị viên: ${problem.lockReason}`
        : 'Tài khoản của bạn đã bị khóa bởi Quản trị viên.',
    };
  }
  if (problem.errorCode === ErrorCode.ACCOUNT_SUSPENDED) {
    const untilText = problem.suspendedUntil
      ? ` đến ${formatDateTimeVn(problem.suspendedUntil)}`
      : '';
    const reasonText = problem.reason ? ` Lý do: ${problem.reason}` : '';
    return {
      kind: 'suspended',
      message: `Tài khoản của bạn đang bị tạm đình chỉ${untilText}.${reasonText}`,
    };
  }
  if (problem.errorCode === ErrorCode.ACCOUNT_TEMPORARILY_LOCKED) {
    return {
      kind: 'locked_temporary',
      message:
        'Tài khoản bị tạm khóa do nhập sai mật khẩu quá nhiều lần. Vui lòng thử lại sau khi hết thời gian chờ.',
      retryAfterSeconds: problem.retryAfterSeconds ?? LOCKOUT_DEFAULT_SECONDS,
    };
  }
  return null;
}

export function mapAuthError(error: unknown): AuthMappedError {
  if (isNetworkError(error)) {
    return {
      kind: 'network',
      message: 'Không thể kết nối tới máy chủ FilmLink. Vui lòng kiểm tra mạng.',
    };
  }
  const problem = normalizeProblemDetail(error);
  const restricted = mapAccountRestrictionError(problem);
  if (restricted) {
    return restricted;
  }
  const matched = problem.errorCode ? AUTH_ERROR_MAP[problem.errorCode] : undefined;
  if (matched) {
    return matched;
  }
  if (problem.status === 409) {
    return AUTH_ERROR_MAP[ErrorCode.ACCOUNT_EMAIL_ALREADY_EXISTS] as AuthMappedError;
  }
  if (problem.errorCode === ErrorCode.VALIDATION_ERROR || problem.status === 400) {
    return { kind: 'validation', message: problem.detail || getErrorMessage(error) };
  }
  return { kind: 'generic', message: getErrorMessage(error) };
}

export function mapAuthErrorMessage(error: unknown): string {
  return mapAuthError(error).message;
}
