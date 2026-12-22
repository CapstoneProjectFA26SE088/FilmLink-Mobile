import { saveRemotePositiveToLibrary } from '@/shared/lib';
import { mapNegativePreviewApiError } from '../model/negative-preview';

export async function runSaveHighResPositive({
  sessionId,
  sessionCode,
  downloadMutate,
}: {
  readonly sessionId: number;
  readonly sessionCode: string;
  readonly downloadMutate: (id: number) => Promise<{ readonly downloadUrl: string }>;
}): Promise<{ readonly notice: string | null; readonly error: string | null }> {
  try {
    const info = await downloadMutate(sessionId);
    const out = await saveRemotePositiveToLibrary(info.downloadUrl, `filmlink-${sessionCode}.jpg`);
    if (out.kind === 'saved') {
      return {
        notice: 'Đã lưu ảnh dương bản độ phân giải cao vào Thư viện ảnh.',
        error: null,
      };
    }
    if (out.kind === 'opened-browser') {
      return {
        notice: 'Đã mở liên kết tải ảnh dương bản độ phân giải cao trên trình duyệt.',
        error: null,
      };
    }
    return { notice: null, error: out.message };
  } catch (err) {
    return { notice: null, error: mapNegativePreviewApiError(err) };
  }
}

export async function runUnlockPositiveDownload({
  sessionId,
  remainingDailyFreeQuota,
  unlockMutate,
  refetchSession,
}: {
  readonly sessionId: number;
  readonly remainingDailyFreeQuota?: number | null;
  readonly unlockMutate: (args: {
    readonly sessionId: number;
    readonly payload: { readonly useFreeQuota: boolean; readonly locale: 'vn' };
  }) => Promise<{ readonly unlocked: boolean; readonly paymentUrl: string | null }>;
  readonly refetchSession: () => Promise<unknown>;
}): Promise<{
  readonly notice: string | null;
  readonly error: string | null;
  readonly paymentUrl: string | null;
}> {
  try {
    const result = await unlockMutate({
      sessionId,
      payload: { useFreeQuota: (remainingDailyFreeQuota ?? 0) > 0, locale: 'vn' },
    });
    if (result.unlocked) {
      await refetchSession();
      return {
        notice: 'Đã mở khóa tải ảnh dương bản độ phân giải cao.',
        error: null,
        paymentUrl: null,
      };
    }
    return { notice: null, error: null, paymentUrl: result.paymentUrl };
  } catch (err) {
    return { notice: null, error: mapNegativePreviewApiError(err), paymentUrl: null };
  }
}
