import { isSafeExternalUrl } from '@/shared/lib';
import { type FetchFn, getDefaultApiFetch } from './http';

export type RemoteImageBlobResult =
  | { readonly ok: true; readonly blob: Blob; readonly mimeType: string | null }
  | {
      readonly ok: false;
      readonly status: number | null;
      readonly isExpired: boolean;
      readonly message: string;
    };

export async function fetchSafeRemoteImageBlob(
  url: string,
  fetchFn: FetchFn = getDefaultApiFetch(),
): Promise<RemoteImageBlobResult> {
  if (!isSafeExternalUrl(url)) {
    return {
      ok: false,
      status: null,
      isExpired: false,
      message: 'Liên kết ảnh không hợp lệ.',
    };
  }
  try {
    const response = await fetchFn(url, { method: 'GET' });
    if (response.status === 403) {
      return {
        ok: false,
        status: 403,
        isExpired: true,
        message: 'Liên kết ảnh đã hết hạn. Đang làm mới liên kết...',
      };
    }
    if (!response.ok) {
      return {
        ok: false,
        status: response.status,
        isExpired: false,
        message: 'Không thể tải ảnh xem trước từ máy chủ.',
      };
    }
    const blob = await response.blob();
    const headerMime = response.headers.get('content-type');
    return {
      ok: true,
      blob,
      mimeType: headerMime || blob.type || null,
    };
  } catch {
    return {
      ok: false,
      status: null,
      isExpired: false,
      message:
        'Không thể tải ảnh từ máy chủ lưu trữ. Bạn có thể lưu ảnh về máy rồi chọn đăng thủ công.',
    };
  }
}
