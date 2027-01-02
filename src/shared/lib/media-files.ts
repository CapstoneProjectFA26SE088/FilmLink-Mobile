import { Directory, File, Paths } from 'expo-file-system';
import * as ImagePicker from 'expo-image-picker';
import * as MediaLibrary from 'expo-media-library';
import { Platform } from 'react-native';
import { DRAFT_DIRECTORY_NAME } from './draft-storage';
import { isSafeExternalUrl, openSafeExternalUrl } from './url-safety';

export const NEGATIVE_MAX_FILE_BYTES = 10 * 1024 * 1024;
export const AVATAR_MAX_FILE_BYTES = 5 * 1024 * 1024;
export const COVER_MAX_FILE_BYTES = 10 * 1024 * 1024;
export const ALLOWED_NEGATIVE_MIME_TYPES = ['image/jpeg', 'image/png'] as const;
export const DRAFT_MEDIA_SUBDIR = 'media';

export type AllowedNegativeMimeType = (typeof ALLOWED_NEGATIVE_MIME_TYPES)[number];

export type PickedNegativeAsset = {
  readonly uri: string;
  readonly name: string;
  readonly mimeType: AllowedNegativeMimeType;
  readonly sizeBytes: number | null;
  readonly blob?: Blob;
};

export type MediaPickOutcome =
  | { readonly kind: 'picked'; readonly asset: PickedNegativeAsset }
  | { readonly kind: 'cancelled' }
  | { readonly kind: 'denied'; readonly message: string }
  | { readonly kind: 'invalid'; readonly message: string };

export type MediaSaveOutcome =
  | { readonly kind: 'saved'; readonly uri: string }
  | { readonly kind: 'opened-browser' }
  | { readonly kind: 'denied'; readonly message: string }
  | { readonly kind: 'failed'; readonly message: string };

export type NegativeValidationResult =
  | { readonly ok: true; readonly mimeType: AllowedNegativeMimeType }
  | { readonly ok: false; readonly message: string };

const MAX_MEDIA_FILENAME_LENGTH = 120;

function sanitizeMediaFileName(rawName: string, fallbackExt = 'jpg'): string {
  const withoutQueryOrFragment = rawName.split(/[?#]/)[0] ?? '';
  const baseName = withoutQueryOrFragment.split(/[\\/]/).pop()?.trim() ?? '';
  const cleaned = baseName.replace(/[^a-zA-Z0-9._-]/g, '_').replace(/^\.+/, '');
  if (cleaned.length === 0 || (baseName.startsWith('.') && !cleaned.includes('.'))) {
    return `negative.${fallbackExt}`;
  }
  if (cleaned.length <= MAX_MEDIA_FILENAME_LENGTH) {
    return cleaned;
  }
  const dotIndex = cleaned.lastIndexOf('.');
  if (dotIndex > 0 && cleaned.length - dotIndex <= 10) {
    const ext = cleaned.slice(dotIndex);
    return `${cleaned.slice(0, MAX_MEDIA_FILENAME_LENGTH - ext.length)}${ext}`;
  }
  return cleaned.slice(0, MAX_MEDIA_FILENAME_LENGTH);
}

function getDraftMediaDirectory(): Directory {
  return new Directory(Paths.document, DRAFT_DIRECTORY_NAME, DRAFT_MEDIA_SUBDIR);
}

function deleteFileQuietly(file: File): void {
  try {
    if (file.exists) {
      file.delete();
    }
  } catch {
    return;
  }
}

export function normalizeNegativeMimeType(
  mimeType?: string | null,
  fileName?: string | null,
): AllowedNegativeMimeType | null {
  const baseMime = mimeType?.trim().toLowerCase().split(';')[0]?.trim() ?? '';
  if (baseMime === 'image/jpeg' || baseMime === 'image/jpg') {
    return 'image/jpeg';
  }
  if (baseMime === 'image/png') {
    return 'image/png';
  }
  if (baseMime.length > 0 && baseMime !== 'application/octet-stream') {
    return null;
  }
  const cleanName = fileName?.split(/[?#]/)[0]?.trim().toLowerCase() ?? '';
  if (cleanName.endsWith('.jpg') || cleanName.endsWith('.jpeg')) {
    return 'image/jpeg';
  }
  if (cleanName.endsWith('.png')) {
    return 'image/png';
  }
  return null;
}

function formatSubjectMessages(subject: string, maxBytes: number = NEGATIVE_MAX_FILE_BYTES) {
  const maxMb = Math.round(maxBytes / (1024 * 1024));
  return {
    invalidType: `Chỉ hỗ trợ ${subject} định dạng JPEG hoặc PNG.`,
    invalidSize: `Kích thước tệp ${subject} không hợp lệ.`,
    tooLarge: `Tệp ${subject} vượt quá giới hạn tối đa ${maxMb} MB.`,
    copyFailed: `Không thể lưu bản sao ${subject} tạm thời.`,
  };
}

export function validateImageAsset(
  mimeType: string | null | undefined,
  fileName: string | null | undefined,
  fileSizeBytes: number | null | undefined,
  subject = 'ảnh âm bản',
  maxBytes: number = NEGATIVE_MAX_FILE_BYTES,
): NegativeValidationResult {
  const messages = formatSubjectMessages(subject, maxBytes);
  const normalized = normalizeNegativeMimeType(mimeType, fileName);
  if (normalized === null) {
    return { ok: false, message: messages.invalidType };
  }
  if (fileSizeBytes !== null && fileSizeBytes !== undefined) {
    if (!Number.isFinite(fileSizeBytes) || fileSizeBytes <= 0) {
      return { ok: false, message: messages.invalidSize };
    }
    if (fileSizeBytes > maxBytes) {
      return { ok: false, message: messages.tooLarge };
    }
  }
  return { ok: true, mimeType: normalized };
}

export function validateNegativeAsset(
  mimeType: string | null | undefined,
  fileName: string | null | undefined,
  fileSizeBytes: number | null | undefined,
  subject = 'ảnh âm bản',
): NegativeValidationResult {
  return validateImageAsset(mimeType, fileName, fileSizeBytes, subject, NEGATIVE_MAX_FILE_BYTES);
}

export function validateAvatarAsset(
  mimeType: string | null | undefined,
  fileName: string | null | undefined,
  fileSizeBytes: number | null | undefined,
): NegativeValidationResult {
  return validateImageAsset(
    mimeType,
    fileName,
    fileSizeBytes,
    'ảnh đại diện',
    AVATAR_MAX_FILE_BYTES,
  );
}

export function validateCoverAsset(
  mimeType: string | null | undefined,
  fileName: string | null | undefined,
  fileSizeBytes: number | null | undefined,
): NegativeValidationResult {
  return validateImageAsset(mimeType, fileName, fileSizeBytes, 'ảnh bìa', COVER_MAX_FILE_BYTES);
}

export async function persistDraftMediaFile(
  sourceUri: string,
  fileName: string,
  platform: string = Platform.OS,
): Promise<string> {
  if (platform === 'web') {
    return sourceUri;
  }
  const mediaDir = getDraftMediaDirectory();
  if (!mediaDir.exists) {
    mediaDir.create({ intermediates: true, idempotent: true });
  }
  const dest = new File(mediaDir, sanitizeMediaFileName(fileName));
  if (sourceUri === dest.uri) {
    return dest.uri;
  }
  await new File(sourceUri).copy(dest, { overwrite: true });
  return dest.uri;
}

export function removeDraftMediaFile(
  localUri: string | null,
  platform: string = Platform.OS,
): void {
  if (platform === 'web' || !localUri) {
    return;
  }
  const mediaDir = getDraftMediaDirectory();
  const prefix = mediaDir.uri.endsWith('/') ? mediaDir.uri : `${mediaDir.uri}/`;
  if (!localUri.startsWith(prefix) || localUri.length <= prefix.length) {
    return;
  }
  const relativePart = localUri.slice(prefix.length);
  if (relativePart.includes('..') || relativePart.includes('/')) {
    return;
  }
  deleteFileQuietly(new File(localUri));
}

export function clearAllDraftMediaFiles(platform: string = Platform.OS): void {
  if (platform === 'web') {
    return;
  }
  const mediaDir = getDraftMediaDirectory();
  if (!mediaDir.exists) {
    return;
  }
  try {
    for (const entry of mediaDir.list()) {
      if (entry instanceof File) {
        deleteFileQuietly(entry);
      }
    }
  } catch {
    return;
  }
}

async function processPickedAsset(
  asset: ImagePicker.ImagePickerAsset,
  platform: string,
  subject = 'ảnh âm bản',
  maxBytes: number = NEGATIVE_MAX_FILE_BYTES,
): Promise<MediaPickOutcome> {
  const fallbackFromUri = asset.uri.split(/[?#]/)[0]?.split(/[\\/]/).pop()?.trim() ?? '';
  const rawName = asset.fileName?.trim() || asset.file?.name?.trim() || fallbackFromUri;
  const rawMime = asset.mimeType ?? asset.file?.type ?? null;
  const rawSize = asset.fileSize ?? asset.file?.size ?? null;
  const validation = validateImageAsset(rawMime, rawName, rawSize, subject, maxBytes);
  if (!validation.ok) {
    return { kind: 'invalid', message: validation.message };
  }
  const fallbackExt = validation.mimeType === 'image/png' ? 'png' : 'jpg';
  const safeName = sanitizeMediaFileName(rawName, fallbackExt);
  let persistedUri: string;
  try {
    persistedUri = await persistDraftMediaFile(asset.uri, safeName, platform);
  } catch {
    return { kind: 'invalid', message: formatSubjectMessages(subject, maxBytes).copyFailed };
  }
  const pickedAsset: PickedNegativeAsset = {
    uri: persistedUri,
    name: safeName,
    mimeType: validation.mimeType,
    sizeBytes: rawSize,
    ...(platform === 'web' && asset.file ? { blob: asset.file } : {}),
  };
  return { kind: 'picked', asset: pickedAsset };
}

type ImageSourceMode = 'camera' | 'library';

type ImagePickCopy = {
  readonly subject: string;
  readonly deniedMessage: string;
  readonly failedMessage: string;
  readonly maxBytes?: number;
  readonly quality?: number;
};

async function pickOrCaptureImage(
  mode: ImageSourceMode,
  copy: ImagePickCopy,
  platform: string,
): Promise<MediaPickOutcome> {
  try {
    const permission =
      mode === 'camera'
        ? await ImagePicker.requestCameraPermissionsAsync()
        : await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!permission.granted) {
      return { kind: 'denied', message: copy.deniedMessage };
    }
    const result =
      mode === 'camera'
        ? await ImagePicker.launchCameraAsync({
            mediaTypes: ['images'],
            quality: copy.quality ?? 0.92,
            allowsEditing: false,
          })
        : await ImagePicker.launchImageLibraryAsync({
            mediaTypes: ['images'],
            quality: copy.quality ?? 1,
            allowsEditing: false,
          });
    const firstAsset = result.assets?.[0];
    if (result.canceled || !firstAsset) {
      return { kind: 'cancelled' };
    }
    return await processPickedAsset(firstAsset, platform, copy.subject, copy.maxBytes);
  } catch {
    return { kind: 'invalid', message: copy.failedMessage };
  }
}

export function pickAvatarFromLibrary(platform: string = Platform.OS): Promise<MediaPickOutcome> {
  return pickOrCaptureImage(
    'library',
    {
      subject: 'ảnh đại diện',
      deniedMessage: 'Cần cấp quyền thư viện ảnh để chọn ảnh đại diện.',
      failedMessage: 'Không thể chọn ảnh đại diện từ thư viện.',
      maxBytes: AVATAR_MAX_FILE_BYTES,
    },
    platform,
  );
}

export function captureAvatarFromCamera(platform: string = Platform.OS): Promise<MediaPickOutcome> {
  return pickOrCaptureImage(
    'camera',
    {
      subject: 'ảnh đại diện',
      deniedMessage: 'Cần cấp quyền máy ảnh để chụp ảnh đại diện.',
      failedMessage: 'Không thể chụp ảnh đại diện từ máy ảnh.',
      maxBytes: AVATAR_MAX_FILE_BYTES,
      quality: 0.9,
    },
    platform,
  );
}

export function captureNegativeFromCamera(
  platform: string = Platform.OS,
): Promise<MediaPickOutcome> {
  return pickOrCaptureImage(
    'camera',
    {
      subject: 'ảnh âm bản',
      deniedMessage: 'Cần cấp quyền máy ảnh để chụp ảnh âm bản phim.',
      failedMessage: 'Không thể chụp ảnh âm bản từ máy ảnh.',
    },
    platform,
  );
}

export function pickNegativeFromLibrary(platform: string = Platform.OS): Promise<MediaPickOutcome> {
  return pickOrCaptureImage(
    'library',
    {
      subject: 'ảnh âm bản',
      deniedMessage: 'Cần cấp quyền thư viện ảnh để chọn ảnh âm bản phim.',
      failedMessage: 'Không thể chọn ảnh âm bản từ thư viện.',
    },
    platform,
  );
}

export function captureSimulationImageFromCamera(
  platform: string = Platform.OS,
): Promise<MediaPickOutcome> {
  return pickOrCaptureImage(
    'camera',
    {
      subject: 'ảnh mẫu',
      deniedMessage: 'Cần cấp quyền máy ảnh để chụp ảnh thử giả lập Film.',
      failedMessage: 'Không thể chụp ảnh từ máy ảnh.',
    },
    platform,
  );
}

export function pickSimulationImageFromLibrary(
  platform: string = Platform.OS,
): Promise<MediaPickOutcome> {
  return pickOrCaptureImage(
    'library',
    {
      subject: 'ảnh mẫu',
      deniedMessage: 'Cần cấp quyền thư viện ảnh để chọn ảnh thử giả lập Film.',
      failedMessage: 'Không thể chọn ảnh từ thư viện.',
    },
    platform,
  );
}

export function captureReviewPhotoFromCamera(
  platform: string = Platform.OS,
): Promise<MediaPickOutcome> {
  return pickOrCaptureImage(
    'camera',
    {
      subject: 'ảnh đánh giá',
      deniedMessage: 'Cần cấp quyền máy ảnh để chụp ảnh đánh giá Phòng Lab.',
      failedMessage: 'Không thể chụp ảnh đánh giá từ máy ảnh.',
      maxBytes: NEGATIVE_MAX_FILE_BYTES,
      quality: 0.85,
    },
    platform,
  );
}

export function pickReviewPhotoFromLibrary(
  platform: string = Platform.OS,
): Promise<MediaPickOutcome> {
  return pickOrCaptureImage(
    'library',
    {
      subject: 'ảnh đánh giá',
      deniedMessage: 'Cần cấp quyền thư viện ảnh để đính kèm ảnh đánh giá Phòng Lab.',
      failedMessage: 'Không thể chọn ảnh đánh giá từ thư viện.',
      maxBytes: NEGATIVE_MAX_FILE_BYTES,
    },
    platform,
  );
}

export function captureFeedPhotoFromCamera(
  platform: string = Platform.OS,
): Promise<MediaPickOutcome> {
  return pickOrCaptureImage(
    'camera',
    {
      subject: 'ảnh bài đăng',
      deniedMessage: 'Cần cấp quyền máy ảnh để chụp ảnh đăng bảng tin.',
      failedMessage: 'Không thể chụp ảnh đăng từ máy ảnh.',
      maxBytes: NEGATIVE_MAX_FILE_BYTES,
      quality: 0.85,
    },
    platform,
  );
}

export function pickFeedPhotoFromLibrary(
  platform: string = Platform.OS,
): Promise<MediaPickOutcome> {
  return pickOrCaptureImage(
    'library',
    {
      subject: 'ảnh bài đăng',
      deniedMessage: 'Cần cấp quyền thư viện ảnh để chọn ảnh đăng bảng tin.',
      failedMessage: 'Không thể chọn ảnh đăng từ thư viện.',
      maxBytes: NEGATIVE_MAX_FILE_BYTES,
      quality: 0.85,
    },
    platform,
  );
}

export function captureComplaintEvidenceFromCamera(
  platform: string = Platform.OS,
): Promise<MediaPickOutcome> {
  return pickOrCaptureImage(
    'camera',
    {
      subject: 'ảnh bằng chứng',
      deniedMessage: 'Cần cấp quyền máy ảnh để chụp ảnh bằng chứng khiếu nại.',
      failedMessage: 'Không thể chụp ảnh bằng chứng từ máy ảnh.',
      maxBytes: NEGATIVE_MAX_FILE_BYTES,
      quality: 0.85,
    },
    platform,
  );
}

export function pickComplaintEvidenceFromLibrary(
  platform: string = Platform.OS,
): Promise<MediaPickOutcome> {
  return pickOrCaptureImage(
    'library',
    {
      subject: 'ảnh bằng chứng',
      deniedMessage: 'Cần cấp quyền thư viện ảnh để chọn ảnh bằng chứng khiếu nại.',
      failedMessage: 'Không thể chọn ảnh bằng chứng từ thư viện.',
      maxBytes: NEGATIVE_MAX_FILE_BYTES,
      quality: 0.9,
    },
    platform,
  );
}

export function pickCoverFromLibrary(platform: string = Platform.OS): Promise<MediaPickOutcome> {
  return pickOrCaptureImage(
    'library',
    {
      subject: 'ảnh bìa',
      deniedMessage: 'Cần cấp quyền thư viện ảnh để chọn ảnh bìa trang cá nhân.',
      failedMessage: 'Không thể chọn ảnh bìa từ thư viện.',
      maxBytes: COVER_MAX_FILE_BYTES,
      quality: 0.9,
    },
    platform,
  );
}

export function captureCoverFromCamera(platform: string = Platform.OS): Promise<MediaPickOutcome> {
  return pickOrCaptureImage(
    'camera',
    {
      subject: 'ảnh bìa',
      deniedMessage: 'Cần cấp quyền máy ảnh để chụp ảnh bìa trang cá nhân.',
      failedMessage: 'Không thể chụp ảnh bìa từ máy ảnh.',
      maxBytes: COVER_MAX_FILE_BYTES,
      quality: 0.9,
    },
    platform,
  );
}

export function pickConsignmentReturnPhotoFromLibrary(
  platform: string = Platform.OS,
): Promise<MediaPickOutcome> {
  return pickOrCaptureImage(
    'library',
    {
      subject: 'ảnh trả hàng',
      deniedMessage: 'Cần cấp quyền thư viện ảnh để chọn ảnh bằng chứng trả hàng.',
      failedMessage: 'Không thể chọn ảnh bằng chứng trả hàng từ thư viện.',
      maxBytes: NEGATIVE_MAX_FILE_BYTES,
      quality: 0.9,
    },
    platform,
  );
}

export function captureConsignmentReturnPhotoFromCamera(
  platform: string = Platform.OS,
): Promise<MediaPickOutcome> {
  return pickOrCaptureImage(
    'camera',
    {
      subject: 'ảnh trả hàng',
      deniedMessage: 'Cần cấp quyền máy ảnh để chụp ảnh bằng chứng trả hàng.',
      failedMessage: 'Không thể chụp ảnh bằng chứng trả hàng từ máy ảnh.',
      maxBytes: NEGATIVE_MAX_FILE_BYTES,
      quality: 0.85,
    },
    platform,
  );
}

async function saveNativePositiveToLibrary(
  downloadUrl: string,
  fileName: string,
): Promise<MediaSaveOutcome> {
  let granted = false;
  try {
    const permission = await MediaLibrary.requestPermissionsAsync(true, ['photo']);
    granted = permission.granted;
  } catch {
    return { kind: 'failed', message: 'Không thể kiểm tra quyền thư viện ảnh.' };
  }
  if (!granted) {
    return { kind: 'denied', message: 'Cần cấp quyền thư viện ảnh để lưu ảnh dương bản.' };
  }
  const safeName = sanitizeMediaFileName(fileName, 'jpg');
  const targetFile = new File(Paths.cache, safeName);
  let downloaded: File | null = null;
  try {
    downloaded = await File.downloadFileAsync(downloadUrl, targetFile, { idempotent: true });
    const createdAsset = await MediaLibrary.Asset.create(downloaded.uri);
    const savedUri = await createdAsset.getUri();
    return { kind: 'saved', uri: savedUri };
  } catch {
    return { kind: 'failed', message: 'Không thể tải hoặc lưu ảnh dương bản vào thư viện.' };
  } finally {
    deleteFileQuietly(downloaded ?? targetFile);
  }
}

export async function saveRemotePositiveToLibrary(
  downloadUrl: string,
  fileName: string,
  platform: string = Platform.OS,
): Promise<MediaSaveOutcome> {
  if (!isSafeExternalUrl(downloadUrl)) {
    return { kind: 'failed', message: 'Liên kết tải ảnh dương bản không hợp lệ.' };
  }
  if (platform === 'web') {
    const opened = await openSafeExternalUrl(downloadUrl);
    return opened
      ? { kind: 'opened-browser' }
      : { kind: 'failed', message: 'Không thể mở liên kết tải ảnh trên trình duyệt.' };
  }
  return saveNativePositiveToLibrary(downloadUrl, fileName);
}

export const saveRemoteImageToLibrary = saveRemotePositiveToLibrary;

export type WebBlobFetchResult =
  | { readonly ok: true; readonly blob: Blob; readonly mimeType: string | null }
  | {
      readonly ok: false;
      readonly status: number | null;
      readonly isExpired: boolean;
      readonly message: string;
    };

export type WebBlobFetcher = (url: string) => Promise<WebBlobFetchResult>;

export type RemoteImageDownloadOutcome =
  | { readonly kind: 'ready'; readonly asset: PickedNegativeAsset }
  | { readonly kind: 'expired'; readonly message: string }
  | { readonly kind: 'failed'; readonly message: string };

export type DownloadRemoteImageOptions = {
  readonly platform?: string;
  readonly webBlobFetcher?: WebBlobFetcher;
};

function isExpiredDownloadError(error: unknown): boolean {
  const message = error instanceof Error ? error.message : String(error ?? '');
  return /\b403\b|forbidden|expired/i.test(message);
}

function createWebObjectUrl(blob: Blob, fallbackUrl: string): string {
  const urlApi = globalThis.URL;
  if (urlApi && typeof urlApi.createObjectURL === 'function') {
    try {
      return urlApi.createObjectURL(blob);
    } catch {
      return fallbackUrl;
    }
  }
  return fallbackUrl;
}

async function downloadWebImageToDraftAsset(
  url: string,
  fileName: string,
  webBlobFetcher: WebBlobFetcher | undefined,
): Promise<RemoteImageDownloadOutcome> {
  if (!webBlobFetcher) {
    return {
      kind: 'failed',
      message:
        'Không thể tải ảnh tự động trên trình duyệt. Vui lòng lưu ảnh về máy rồi đăng thủ công.',
    };
  }
  const fetched = await webBlobFetcher(url);
  if (!fetched.ok) {
    return fetched.isExpired
      ? { kind: 'expired', message: fetched.message }
      : { kind: 'failed', message: fetched.message };
  }
  const validation = validateImageAsset(
    fetched.mimeType,
    fileName,
    fetched.blob.size,
    'ảnh bài đăng',
    NEGATIVE_MAX_FILE_BYTES,
  );
  if (!validation.ok) {
    return { kind: 'failed', message: validation.message };
  }
  const fallbackExt = validation.mimeType === 'image/png' ? 'png' : 'jpg';
  const safeName = sanitizeMediaFileName(fileName, fallbackExt);
  return {
    kind: 'ready',
    asset: {
      uri: createWebObjectUrl(fetched.blob, url),
      name: safeName,
      mimeType: validation.mimeType,
      sizeBytes: fetched.blob.size,
      blob: fetched.blob,
    },
  };
}

async function downloadNativeImageToDraftAsset(
  url: string,
  fileName: string,
): Promise<RemoteImageDownloadOutcome> {
  const mediaDir = getDraftMediaDirectory();
  if (!mediaDir.exists) {
    mediaDir.create({ intermediates: true, idempotent: true });
  }
  const safeName = sanitizeMediaFileName(`archive-${Date.now()}-${fileName}`, 'jpg');
  const targetFile = new File(mediaDir, safeName);
  let downloaded: File | null = null;
  try {
    downloaded = await File.downloadFileAsync(url, targetFile, { idempotent: true });
    const meta = downloaded as unknown as {
      readonly type?: string | null;
      readonly size?: number | null;
    };
    const rawSize = typeof meta.size === 'number' && Number.isFinite(meta.size) ? meta.size : null;
    const validation = validateImageAsset(
      meta.type ?? null,
      safeName,
      rawSize,
      'ảnh bài đăng',
      NEGATIVE_MAX_FILE_BYTES,
    );
    if (!validation.ok) {
      deleteFileQuietly(downloaded);
      return { kind: 'failed', message: validation.message };
    }
    return {
      kind: 'ready',
      asset: {
        uri: downloaded.uri,
        name: safeName,
        mimeType: validation.mimeType,
        sizeBytes: rawSize,
      },
    };
  } catch (error) {
    deleteFileQuietly(downloaded ?? targetFile);
    if (isExpiredDownloadError(error)) {
      return {
        kind: 'expired',
        message: 'Liên kết ảnh đã hết hạn. Đang làm mới liên kết, vui lòng thử lại.',
      };
    }
    return {
      kind: 'failed',
      message: 'Không thể tải ảnh từ kho để đăng lên Cộng đồng.',
    };
  }
}

export async function downloadRemoteImageToDraftAsset(
  url: string,
  fileName: string,
  options?: DownloadRemoteImageOptions,
): Promise<RemoteImageDownloadOutcome> {
  if (!isSafeExternalUrl(url)) {
    return { kind: 'failed', message: 'Liên kết ảnh không hợp lệ.' };
  }
  const platform = options?.platform ?? Platform.OS;
  if (platform === 'web') {
    return downloadWebImageToDraftAsset(url, fileName, options?.webBlobFetcher);
  }
  return downloadNativeImageToDraftAsset(url, fileName);
}
