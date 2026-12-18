import type {
  ExpertApplicationResponse,
  ExpertApplicationStatusValue,
  ExpertArticleCategory,
  ExpertArticleKbStatus,
  ExpertArticleResponse,
  ExpertArticleStatus,
} from '@/shared/api';
import {
  ErrorCode,
  isValidExpertHttpUrl,
  MAX_EXPERT_ARTICLE_CONTENT_CHARS,
  MAX_EXPERT_ARTICLE_TITLE_CHARS,
  MAX_EXPERT_PORTFOLIO_URLS,
  MIN_EXPERT_ARTICLE_CONTENT_CHARS,
  MIN_EXPERT_ARTICLE_TITLE_CHARS,
  Role,
  sumExpertPortfolioUrlChars,
  validateExpertApplicationExperience,
  validateExpertPortfolioUrls,
} from '@/shared/domain';
import {
  getErrorMessage,
  getFieldErrors,
  hasErrorCode,
  normalizeProblemDetail,
} from '@/shared/lib';
import type { BadgeTone } from '@/shared/ui';

export const EXPERT_ARTICLE_CATEGORY_OPTIONS: readonly {
  readonly value: ExpertArticleCategory;
  readonly label: string;
}[] = [
  { value: 'TUTORIAL', label: 'Hướng dẫn' },
  { value: 'FILM_REVIEW', label: 'Review Film' },
  { value: 'CAMERA_REVIEW', label: 'Review Máy' },
  { value: 'LENS_REVIEW', label: 'Review Lens' },
];

export function canAccessExpertStudio(role: Role): boolean {
  return role === Role.PHOTOGRAPHY_EXPERT || role === Role.ADMIN;
}

export function isValidHttpPortfolioUrl(url: string): boolean {
  return isValidExpertHttpUrl(url);
}

export function computePortfolioTotalChars(urls: readonly string[]): number {
  return sumExpertPortfolioUrlChars(urls);
}

export function extractDraftPortfolioUrls(draft: {
  readonly portfolioUrls?: readonly string[];
  readonly portfolioUrl?: string;
}): string[] {
  if (draft.portfolioUrls && draft.portfolioUrls.length > 0) {
    return draft.portfolioUrls.slice(0, MAX_EXPERT_PORTFOLIO_URLS);
  }
  return [draft.portfolioUrl ?? ''];
}

export function validateExpertApplicationDraft(draft: {
  readonly portfolioUrls: readonly string[];
  readonly experience: string;
}): {
  readonly portfolioError: string | null;
  readonly experienceError: string | null;
  readonly cleanedUrls: readonly string[];
  readonly trimmedExperience: string;
} {
  const cleanedUrls = draft.portfolioUrls
    .map((item) => item.trim())
    .filter((item) => item.length > 0);
  const portfolioError = validateExpertPortfolioUrls(draft.portfolioUrls);
  const experienceError = validateExpertApplicationExperience(draft.experience);
  return {
    portfolioError,
    experienceError,
    cleanedUrls,
    trimmedExperience: draft.experience.trim(),
  };
}

export function validateExpertArticleForm(input: {
  readonly title: string;
  readonly category: ExpertArticleCategory;
  readonly content: string;
}): {
  readonly titleError: string | null;
  readonly contentError: string | null;
  readonly valid: boolean;
} {
  const titleLen = input.title.trim().length;
  const contentLen = input.content.trim().length;
  const titleError =
    titleLen < MIN_EXPERT_ARTICLE_TITLE_CHARS || titleLen > MAX_EXPERT_ARTICLE_TITLE_CHARS
      ? `Tiêu đề cần từ ${MIN_EXPERT_ARTICLE_TITLE_CHARS} đến ${MAX_EXPERT_ARTICLE_TITLE_CHARS} ký tự.`
      : null;
  const contentError =
    contentLen < MIN_EXPERT_ARTICLE_CONTENT_CHARS || contentLen > MAX_EXPERT_ARTICLE_CONTENT_CHARS
      ? `Nội dung Markdown cần từ ${MIN_EXPERT_ARTICLE_CONTENT_CHARS} đến ${MAX_EXPERT_ARTICLE_CONTENT_CHARS} ký tự.`
      : null;
  return {
    titleError,
    contentError,
    valid: titleError === null && contentError === null,
  };
}

export function canSubmitArticleToKb(
  article: Pick<ExpertArticleResponse, 'status' | 'kbStatus'>,
): boolean {
  if (article.status !== 'PUBLISHED') {
    return false;
  }
  return article.kbStatus !== 'PENDING_REVIEW' && article.kbStatus !== 'APPROVED';
}

export function shouldShowUpgradeForm(params: {
  readonly hasApplication: boolean;
  readonly status: ExpertApplicationStatusValue | null;
  readonly isResubmitting: boolean;
}): boolean {
  if (!params.hasApplication) {
    return true;
  }
  return params.status === 'REJECTED' && params.isResubmitting;
}

export function getExpertApplicationStatusMeta(status: ExpertApplicationStatusValue): {
  readonly label: string;
  readonly tone: BadgeTone;
} {
  switch (status) {
    case 'APPROVED':
      return { label: 'Đã phê duyệt Chuyên gia', tone: 'success' };
    case 'REJECTED':
      return { label: 'Cần bổ sung hồ sơ', tone: 'danger' };
    default:
      return { label: 'Đang chờ thẩm định', tone: 'warning' };
  }
}

export function getExpertArticleCategoryLabel(category: ExpertArticleCategory): string {
  switch (category) {
    case 'FILM_REVIEW':
      return 'Đánh giá phim';
    case 'CAMERA_REVIEW':
      return 'Đánh giá máy ảnh';
    case 'LENS_REVIEW':
      return 'Đánh giá ống kính';
    default:
      return 'Hướng dẫn kỹ thuật';
  }
}

export function getExpertArticleStatusMeta(status: ExpertArticleStatus): {
  readonly label: string;
  readonly tone: BadgeTone;
} {
  switch (status) {
    case 'PUBLISHED':
      return { label: 'Đã xuất bản', tone: 'success' };
    case 'HIDDEN':
      return { label: 'Đang ẩn', tone: 'warning' };
    default:
      return { label: 'Đã gỡ', tone: 'neutral' };
  }
}

export function getExpertArticleKbStatusMeta(kbStatus: ExpertArticleKbStatus): {
  readonly label: string;
  readonly tone: BadgeTone;
} {
  switch (kbStatus) {
    case 'APPROVED':
      return { label: 'Đã vào Knowledge Base', tone: 'success' };
    case 'PENDING_REVIEW':
      return { label: 'Chờ duyệt Knowledge Base', tone: 'warning' };
    case 'REJECTED':
      return { label: 'Từ chối Knowledge Base', tone: 'danger' };
    case 'WITHDRAWN':
      return { label: 'Đã rút khỏi KB', tone: 'neutral' };
    default:
      return { label: 'Chưa gửi duyệt KB', tone: 'neutral' };
  }
}

export function classifyExpertApplicationError(error: unknown): {
  readonly message: string;
  readonly refreshApplication: boolean;
  readonly refreshAccount: boolean;
  readonly fieldErrors: { readonly portfolio?: string; readonly experience?: string };
} {
  if (hasErrorCode(error, ErrorCode.EXPERT_APPLICATION_PENDING_EXISTS)) {
    return {
      message: 'Bạn đã có hồ sơ đang chờ thẩm định. Hệ thống sẽ cập nhật trạng thái mới nhất.',
      refreshApplication: true,
      refreshAccount: false,
      fieldErrors: {},
    };
  }
  if (hasErrorCode(error, ErrorCode.EXPERT_ALREADY_GRANTED)) {
    return {
      message: 'Tài khoản của bạn đã được cấp quyền Chuyên gia Nhiếp ảnh.',
      refreshApplication: true,
      refreshAccount: true,
      fieldErrors: {},
    };
  }
  const fields = getFieldErrors(error);
  const problem = normalizeProblemDetail(error);
  if (problem.status === 400 && Object.keys(fields).length > 0) {
    return {
      message: 'Vui lòng kiểm tra lại thông tin hồ sơ nâng cấp.',
      refreshApplication: false,
      refreshAccount: false,
      fieldErrors: {
        portfolio: fields.portfolioUrls ?? fields['portfolioUrls[0]'],
        experience: fields.experienceSummary,
      },
    };
  }
  return {
    message: getErrorMessage(error),
    refreshApplication: false,
    refreshAccount: false,
    fieldErrors: {},
  };
}

export function mapExpertArticleErrorMessage(error: unknown): string {
  if (hasErrorCode(error, ErrorCode.ARTICLE_KB_SUBMISSION_INVALID)) {
    return 'Bài viết phải ở trạng thái Đã xuất bản và chưa ở hàng đợi hoặc trong Knowledge Base.';
  }
  const problem = normalizeProblemDetail(error);
  if (problem.status === 403) {
    return 'Tài khoản hiện không có quyền Chuyên gia hoặc phiên truy cập chưa cập nhật vai trò mới. Hãy đăng nhập lại nếu vừa được duyệt.';
  }
  if (problem.status === 404) {
    return 'Không tìm thấy bài viết hoặc bài viết đã bị gỡ.';
  }
  if (problem.status === 400) {
    const fields = getFieldErrors(error);
    const firstFieldMessage = Object.values(fields)[0];
    if (firstFieldMessage) {
      return firstFieldMessage;
    }
  }
  return getErrorMessage(error);
}

export function sortPortfolioRowList(
  application: ExpertApplicationResponse | null | undefined,
): readonly string[] {
  return application?.portfolioUrls ?? [];
}
