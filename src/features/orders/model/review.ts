import type { LabReviewResponse } from '@/shared/api';
import { ContentStatus, ErrorCode } from '@/shared/domain';
import { getErrorMessage, isNetworkError, normalizeProblemDetail } from '@/shared/lib';

export const MIN_LAB_REVIEW_RATING = 1;
export const MAX_LAB_REVIEW_RATING = 5;
export const MIN_LAB_REVIEW_CONTENT_CHARS = 20;
export const MAX_LAB_REVIEW_CONTENT_CHARS = 2000;
export const MAX_LAB_REVIEW_PHOTOS = 5;

export type ValidateLabReviewDraftInput = {
  readonly rating: number;
  readonly content: string;
  readonly keptPhotoCount: number;
  readonly newPhotoCount: number;
};

export function validateLabReviewDraft({
  rating,
  content,
  keptPhotoCount,
  newPhotoCount,
}: ValidateLabReviewDraftInput): string | null {
  if (
    !Number.isInteger(rating) ||
    rating < MIN_LAB_REVIEW_RATING ||
    rating > MAX_LAB_REVIEW_RATING
  ) {
    return 'Vui lòng chọn mức đánh giá từ 1 đến 5 sao.';
  }
  const trimmedLength = content.trim().length;
  if (trimmedLength < MIN_LAB_REVIEW_CONTENT_CHARS) {
    return `Nội dung đánh giá cần tối thiểu ${MIN_LAB_REVIEW_CONTENT_CHARS} ký tự.`;
  }
  if (trimmedLength > MAX_LAB_REVIEW_CONTENT_CHARS) {
    return `Nội dung đánh giá tối đa ${MAX_LAB_REVIEW_CONTENT_CHARS} ký tự.`;
  }
  if (keptPhotoCount + newPhotoCount > MAX_LAB_REVIEW_PHOTOS) {
    return `Tổng số ảnh đính kèm tối đa ${MAX_LAB_REVIEW_PHOTOS} ảnh.`;
  }
  return null;
}

export function canEditLabReview(
  review: Pick<LabReviewResponse, 'status' | 'editableUntil'>,
  nowMs: number = Date.now(),
): boolean {
  if (review.status !== ContentStatus.VISIBLE) {
    return false;
  }
  const editableUntilMs = Date.parse(review.editableUntil);
  return !Number.isNaN(editableUntilMs) && editableUntilMs > nowMs;
}

export function formatReviewNotEligibleReason(reasonIfNot: string | null | undefined): string {
  switch (reasonIfNot) {
    case 'ORDER_NOT_CLOSED':
      return 'Bạn chỉ có thể đánh giá Phòng Lab sau khi hoàn tất nhận phim cho đơn hàng này.';
    case 'ORDER_CANCELLED':
      return 'Đơn hàng đã hủy nên không thể gửi đánh giá Phòng Lab.';
    default:
      return 'Đơn hàng này hiện chưa đủ điều kiện gửi đánh giá.';
  }
}

const REVIEW_ERROR_MAP: Readonly<Record<string, string>> = {
  [ErrorCode.REVIEW_ALREADY_EXISTS]: 'Đơn hàng này đã có đánh giá trước đó.',
  [ErrorCode.REVIEW_ORDER_NOT_ELIGIBLE]:
    'Chỉ đơn hàng đã hoàn tất nhận phim mới có thể gửi đánh giá.',
  [ErrorCode.REVIEW_EDIT_WINDOW_EXPIRED]:
    'Đã quá thời hạn 7 ngày kể từ khi đăng để chỉnh sửa đánh giá này.',
  [ErrorCode.REVIEW_NOT_VISIBLE]: 'Đánh giá hiện đã bị ẩn hoặc gỡ bỏ nên không thể chỉnh sửa.',
  [ErrorCode.REVIEW_NOT_FOUND]: 'Không tìm thấy đánh giá yêu cầu.',
  [ErrorCode.ORDER_NOT_FOUND]: 'Không tìm thấy đơn hàng yêu cầu.',
  [ErrorCode.STORAGE_FILE_TYPE_NOT_ALLOWED]: 'Chỉ hỗ trợ ảnh đánh giá định dạng JPEG hoặc PNG.',
  [ErrorCode.STORAGE_FILE_TOO_LARGE]: 'Tệp ảnh đánh giá vượt quá giới hạn tối đa 10 MB.',
};

export function mapLabReviewApiError(error: unknown): string {
  if (isNetworkError(error)) {
    return 'Không thể kết nối tới máy chủ FilmLink. Vui lòng kiểm tra kết nối mạng.';
  }
  const problem = normalizeProblemDetail(error);
  const mapped = problem.errorCode ? REVIEW_ERROR_MAP[problem.errorCode] : undefined;
  if (mapped) {
    return mapped;
  }
  const detail = getErrorMessage(error);
  return detail || 'Không thể xử lý đánh giá Phòng Lab. Vui lòng thử lại.';
}
