import { ErrorCode, validateChangePasswordInput } from '@/shared/domain';
import {
  formatInitials,
  getErrorMessage,
  hasErrorCode,
  isNetworkError,
  normalizeProblemDetail,
} from '@/shared/lib';
import type { ThemePreference } from '@/shared/theme';

export const THEME_OPTIONS: readonly { readonly value: ThemePreference; readonly label: string }[] =
  [
    { value: 'system', label: 'Hệ thống' },
    { value: 'light', label: 'Sáng' },
    { value: 'dark', label: 'Tối' },
  ];

export function extractProfileInitials(name: string): string {
  return formatInitials(name);
}

export function describeThemeOption(preference: ThemePreference): string {
  switch (preference) {
    case 'system':
      return 'Theo cài đặt thiết bị (System)';
    case 'light':
      return 'Chế độ Sáng (Light)';
    case 'dark':
      return 'Chế độ Tối (Dark)';
  }
}

export function validateChangePasswordForm(
  oldPass: string,
  newPass: string,
  confirmPass: string,
): string | null {
  if (newPass !== confirmPass) {
    return 'Mật khẩu xác nhận không khớp với mật khẩu mới.';
  }
  return validateChangePasswordInput(oldPass, newPass);
}

export function mapChangePasswordErrorMessage(error: unknown): string {
  if (hasErrorCode(error, ErrorCode.ACCOUNT_OLD_PASSWORD_INVALID)) {
    return 'Mật khẩu hiện tại không chính xác.';
  }
  if (hasErrorCode(error, ErrorCode.ACCOUNT_NEW_PASSWORD_SAME_AS_OLD)) {
    return 'Mật khẩu mới phải khác mật khẩu hiện tại.';
  }
  if (isNetworkError(error)) {
    return 'Không thể kết nối máy chủ. Vui lòng kiểm tra mạng và thử lại.';
  }
  return getErrorMessage(error);
}

export function mapUpdateAccountErrorMessage(error: unknown): string {
  if (isNetworkError(error)) {
    return 'Không thể kết nối máy chủ. Vui lòng kiểm tra mạng và thử lại.';
  }
  const detail = normalizeProblemDetail(error);
  if (detail.status === 401) {
    return 'Phiên đăng nhập đã hết hạn. Vui lòng đăng nhập lại.';
  }
  return getErrorMessage(error, 'Không thể cập nhật thông tin tài khoản.');
}

export function mapAvatarUploadErrorMessage(error: unknown): string {
  if (isNetworkError(error)) {
    return 'Không thể kết nối máy chủ. Vui lòng kiểm tra mạng và thử lại.';
  }
  if (hasErrorCode(error, ErrorCode.STORAGE_FILE_TYPE_NOT_ALLOWED)) {
    return 'Chỉ hỗ trợ ảnh đại diện định dạng JPEG hoặc PNG.';
  }
  if (hasErrorCode(error, ErrorCode.STORAGE_FILE_TOO_LARGE)) {
    return 'Tệp ảnh đại diện vượt quá giới hạn tối đa 5 MB.';
  }
  const detail = normalizeProblemDetail(error);
  if (detail.status === 401) {
    return 'Phiên đăng nhập đã hết hạn. Vui lòng đăng nhập lại.';
  }
  return getErrorMessage(error, 'Không thể cập nhật ảnh đại diện.');
}

export function mapCoverUploadErrorMessage(error: unknown): string {
  if (isNetworkError(error)) {
    return 'Không thể kết nối máy chủ. Vui lòng kiểm tra mạng và thử lại.';
  }
  if (hasErrorCode(error, ErrorCode.STORAGE_FILE_TYPE_NOT_ALLOWED)) {
    return 'Chỉ hỗ trợ ảnh bìa định dạng JPEG hoặc PNG.';
  }
  if (hasErrorCode(error, ErrorCode.STORAGE_FILE_TOO_LARGE)) {
    return 'Tệp ảnh bìa vượt quá giới hạn tối đa 10 MB.';
  }
  const detail = normalizeProblemDetail(error);
  if (detail.status === 401) {
    return 'Phiên đăng nhập đã hết hạn. Vui lòng đăng nhập lại.';
  }
  return getErrorMessage(error, 'Không thể cập nhật ảnh bìa.');
}

export function resolveProfileDisplayFields({
  account,
  user,
}: {
  readonly account:
    | {
        readonly role?: string;
        readonly fullName?: string;
        readonly email?: string;
        readonly phoneNumber?: string | null;
        readonly avatarUrl?: string | null;
        readonly coverUrl?: string | null;
      }
    | undefined;
  readonly user: {
    readonly role?: string;
    readonly fullName?: string;
    readonly email?: string;
    readonly phoneNumber?: string;
    readonly avatarUrl?: string;
    readonly coverUrl?: string;
    readonly bio?: string;
  } | null;
}) {
  const displayName = account?.fullName ?? user?.fullName ?? 'Chưa đăng nhập';
  const displayEmail = account?.email ?? user?.email ?? '';
  const displayPhone = account?.phoneNumber ?? user?.phoneNumber ?? '';
  const personalInfoSubtitle = displayPhone.trim()
    ? `${displayName} · ${displayPhone}`
    : displayName;
  return {
    displayName,
    displayEmail,
    displayPhone,
    personalInfoSubtitle,
    rawAvatarUrl: account?.avatarUrl ?? user?.avatarUrl ?? null,
    rawCoverUrl: account?.coverUrl ?? user?.coverUrl ?? null,
    initialFullName: account?.fullName ?? user?.fullName ?? '',
    initialBio: user?.bio ?? '',
  };
}
