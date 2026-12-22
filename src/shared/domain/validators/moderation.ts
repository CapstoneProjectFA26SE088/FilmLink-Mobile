import { ErrorCode } from '../enums';

export const MAX_CONTENT_REPORT_DESCRIPTION_CHARS = 500;

export const REPORTABLE_CONTENT_TYPES = [
  'LAB_REVIEW',
  'PHOTO_FEED_POST',
  'PHOTO_FEED_COMMENT',
  'FORUM_THREAD',
  'FORUM_ANSWER',
] as const;
export type ReportableContentType = (typeof REPORTABLE_CONTENT_TYPES)[number];

export const MODERATABLE_CONTENT_TYPES = [
  'PHOTO_FEED_POST',
  'PHOTO_FEED_COMMENT',
  'LAB_REVIEW',
  'FORUM_THREAD',
  'FORUM_ANSWER',
  'CONSIGNMENT_LISTING',
] as const;
export type ModeratableContentType = (typeof MODERATABLE_CONTENT_TYPES)[number];

export const MODERATION_VIOLATION_TYPES = [
  'SPAM',
  'FRAUD',
  'INAPPROPRIATE_CONTENT',
  'MISINFORMATION',
  'COPYRIGHT_INFRINGEMENT',
  'OTHER',
] as const;
export type ModerationViolationType = (typeof MODERATION_VIOLATION_TYPES)[number];

export type ContentReportUiStatus = 'OPEN' | 'HANDLED';
export type ContentReportOutcome = 'CONTENT_ACTIONED' | 'NO_VIOLATION';

export type ViolationOptionMeta = {
  readonly value: ModerationViolationType;
  readonly label: string;
  readonly hint: string;
};

export const VIOLATION_TYPE_OPTIONS: readonly ViolationOptionMeta[] = [
  {
    value: 'SPAM',
    label: 'Spam / Quảng cáo',
    hint: 'Chứa liên kết rác, nội dung lặp lại hoặc quảng cáo trái phép.',
  },
  {
    value: 'FRAUD',
    label: 'Lừa đảo / Gian lận',
    hint: 'Dấu hiệu gian lận đánh giá hoặc dẫn dụ giao dịch giả mạo.',
  },
  {
    value: 'INAPPROPRIATE_CONTENT',
    label: 'Nội dung không phù hợp',
    hint: 'Ngôn từ công kích, nhạy cảm hoặc phản cảm.',
  },
  {
    value: 'MISINFORMATION',
    label: 'Thông tin sai lệch',
    hint: 'Thông tin kỹ thuật hoặc mô tả dịch vụ sai sự thật.',
  },
  {
    value: 'COPYRIGHT_INFRINGEMENT',
    label: 'Vi phạm bản quyền',
    hint: 'Sử dụng hình ảnh hoặc nội dung thuộc quyền sở hữu của người khác.',
  },
  {
    value: 'OTHER',
    label: 'Lý do khác',
    hint: 'Nhập mô tả chi tiết (tối đa 500 ký tự).',
  },
];

export function validateContentReportDraft(
  violationType: ModerationViolationType,
  description: string,
): string | null {
  const trimmed = description.trim();
  if (trimmed.length > MAX_CONTENT_REPORT_DESCRIPTION_CHARS) {
    return `Mô tả chi tiết tối đa ${MAX_CONTENT_REPORT_DESCRIPTION_CHARS} ký tự.`;
  }
  if (violationType === 'OTHER' && trimmed.length === 0) {
    return 'Vui lòng nhập mô tả chi tiết khi chọn lý do khác.';
  }
  return null;
}

export function formatReportTargetTypeLabel(targetType: ModeratableContentType): string {
  switch (targetType) {
    case 'LAB_REVIEW':
      return 'Đánh giá Phòng Lab';
    case 'PHOTO_FEED_POST':
      return 'Bài viết Photo Feed';
    case 'PHOTO_FEED_COMMENT':
      return 'Bình luận Photo Feed';
    case 'FORUM_THREAD':
      return 'Chủ đề Hỏi đáp';
    case 'FORUM_ANSWER':
      return 'Câu trả lời Hỏi đáp';
    case 'CONSIGNMENT_LISTING':
      return 'Tin ký gửi';
  }
}

export function formatViolationTypeLabel(violationType: ModerationViolationType): string {
  const found = VIOLATION_TYPE_OPTIONS.find((item) => item.value === violationType);
  return found?.label ?? violationType;
}

export function getContentReportStatusMeta(
  status: ContentReportUiStatus,
  outcome: ContentReportOutcome | null,
): {
  readonly label: string;
  readonly tone: 'warning' | 'success' | 'neutral';
} {
  if (status === 'OPEN') {
    return { label: 'Đang chờ xử lý', tone: 'warning' };
  }
  if (outcome === 'CONTENT_ACTIONED') {
    return { label: 'Đã xử lý vi phạm', tone: 'success' };
  }
  return { label: 'Chưa ghi nhận vi phạm', tone: 'neutral' };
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

export function mapContentReportApiError(error: unknown): string {
  const problem = extractProblemFields(error);
  if (problem.errorCode === 'NETWORK_ERROR' || problem.status === 0) {
    return 'Không thể kết nối tới máy chủ FilmLink. Vui lòng kiểm tra kết nối mạng.';
  }
  switch (problem.errorCode) {
    case ErrorCode.REPORT_ALREADY_SUBMITTED:
      return 'Bạn đã gửi báo cáo cho nội dung này trước đó.';
    case ErrorCode.REPORT_OWN_CONTENT:
      return 'Bạn không thể tự báo cáo nội dung của chính mình.';
    case ErrorCode.REPORT_DAILY_LIMIT_EXCEEDED:
      return 'Bạn đã đạt giới hạn báo cáo nội dung trong ngày. Vui lòng thử lại sau.';
    case ErrorCode.REPORT_TARGET_NOT_SUPPORTED:
      return 'Loại nội dung này hiện không hỗ trợ báo cáo trực tuyến.';
    case ErrorCode.RESOURCE_NOT_FOUND:
      return 'Không tìm thấy nội dung hoặc nội dung đã bị gỡ bỏ.';
    default:
      if (typeof problem.detail === 'string' && problem.detail.trim().length > 0) {
        return problem.detail;
      }
      if (error instanceof Error && error.message.trim().length > 0) {
        return error.message;
      }
      return 'Không thể gửi báo cáo nội dung. Vui lòng thử lại.';
  }
}
