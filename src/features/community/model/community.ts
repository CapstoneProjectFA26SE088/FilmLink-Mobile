import type { ExpertArticleCategory, ExpertArticleKbStatus } from '@/shared/api';
import type { ContentStatus, PhotoFeedPost } from '@/shared/domain';
import { ErrorCode, Role } from '@/shared/domain';
import { getErrorMessage, hasErrorCode, normalizeProblemDetail } from '@/shared/lib';
import type { BadgeTone, FilterChipOption } from '@/shared/ui';

export type CommunitySection = 'feed' | 'articles';

export type FeedFilterValue = 'all' | 'LAB' | 'USER' | 'mine';

export type PublicArticleCategoryFilter = 'all' | ExpertArticleCategory;

export const MIN_FEED_IMAGES = 1;
export const MAX_FEED_IMAGES = 10;
export const MAX_FEED_CAPTION_CHARS = 2000;
export const MAX_FEED_FILM_STOCK_TEXT_CHARS = 120;
export const MAX_FEED_CAMERA_CHARS = 120;
export const MAX_FEED_COMMENT_CHARS = 1000;

export const FEED_FILTER_OPTIONS: readonly FilterChipOption<FeedFilterValue>[] = [
  { value: 'all', label: 'Tất cả' },
  { value: 'LAB', label: 'Phòng Lab' },
  { value: 'USER', label: 'Nhiếp ảnh gia' },
  { value: 'mine', label: 'Bài của tôi' },
];

export const GUEST_FEED_FILTER_OPTIONS: readonly FilterChipOption<FeedFilterValue>[] = [
  { value: 'all', label: 'Tất cả' },
  { value: 'LAB', label: 'Phòng Lab' },
  { value: 'USER', label: 'Nhiếp ảnh gia' },
];

export const PUBLIC_ARTICLE_CATEGORY_FILTER_OPTIONS: readonly FilterChipOption<PublicArticleCategoryFilter>[] =
  [
    { value: 'all', label: 'Tất cả' },
    { value: 'TUTORIAL', label: 'Hướng dẫn' },
    { value: 'FILM_REVIEW', label: 'Review Film' },
    { value: 'CAMERA_REVIEW', label: 'Review Máy' },
    { value: 'LENS_REVIEW', label: 'Review Lens' },
  ];

export function buildExifSummary(
  post: Pick<PhotoFeedPost, 'cameraModel' | 'lensModel' | 'filmStock' | 'developedAtLab'>,
): string {
  return `${post.cameraModel} · ${post.lensModel} · ${post.filmStock} @ ${post.developedAtLab}`;
}

export function resolveAuthorInitials(displayName: string): string {
  const parts = displayName.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) {
    return 'FL';
  }
  if (parts.length === 1) {
    return parts[0]?.slice(0, 2).toUpperCase() ?? 'FL';
  }
  return `${parts[0]?.[0] ?? ''}${parts[parts.length - 1]?.[0] ?? ''}`.toUpperCase();
}

export function getRoleBadgeMeta(role: Role): {
  readonly label: string;
  readonly tone: BadgeTone;
} | null {
  switch (role) {
    case Role.PHOTOGRAPHY_EXPERT:
      return { label: 'Chuyên gia', tone: 'brand' };
    case Role.FILM_LAB_OWNER:
      return { label: 'Phòng Lab', tone: 'info' };
    default:
      return null;
  }
}

export function getPostStatusMeta(status: ContentStatus): {
  readonly label: string;
  readonly tone: BadgeTone;
} {
  switch (status) {
    case 'VISIBLE':
      return { label: 'Đang hiển thị', tone: 'success' };
    case 'HIDDEN':
      return { label: 'Đang ẩn', tone: 'warning' };
    default:
      return { label: 'Đã gỡ', tone: 'neutral' };
  }
}

export function getPublicArticleCategoryLabel(category: ExpertArticleCategory): string {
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

export function getPublicArticleKbBadgeMeta(kbStatus: ExpertArticleKbStatus): {
  readonly label: string;
  readonly tone: BadgeTone;
} | null {
  if (kbStatus === 'APPROVED') {
    return { label: 'Đã vào Knowledge Base', tone: 'success' };
  }
  return null;
}

export type FeedPostDraftValidation = {
  readonly valid: boolean;
  readonly images: string | null;
  readonly filmStock: string | null;
  readonly caption: string | null;
  readonly camera: string | null;
};

export function validateFeedPostDraft(input: {
  readonly mode: 'create' | 'edit';
  readonly caption: string;
  readonly filmStockId: number | null;
  readonly filmStockNameText: string;
  readonly camera: string;
  readonly imageCount: number;
}): FeedPostDraftValidation {
  const images =
    input.mode === 'create' &&
    (input.imageCount < MIN_FEED_IMAGES || input.imageCount > MAX_FEED_IMAGES)
      ? `Vui lòng chọn từ ${MIN_FEED_IMAGES} đến ${MAX_FEED_IMAGES} ảnh định dạng JPEG hoặc PNG.`
      : null;

  const hasStockId = input.filmStockId !== null && input.filmStockId > 0;
  const hasStockText = input.filmStockNameText.trim().length > 0;
  const filmStock =
    hasStockId && hasStockText
      ? 'Chỉ chọn một loại film từ danh mục hoặc nhập tên film thủ công.'
      : input.filmStockNameText.trim().length > MAX_FEED_FILM_STOCK_TEXT_CHARS
        ? `Tên film tối đa ${MAX_FEED_FILM_STOCK_TEXT_CHARS} ký tự.`
        : null;

  const caption =
    input.caption.trim().length > MAX_FEED_CAPTION_CHARS
      ? `Chú thích tối đa ${MAX_FEED_CAPTION_CHARS} ký tự.`
      : null;

  const camera =
    input.camera.trim().length > MAX_FEED_CAMERA_CHARS
      ? `Tên máy ảnh tối đa ${MAX_FEED_CAMERA_CHARS} ký tự.`
      : null;

  return {
    valid: images === null && filmStock === null && caption === null && camera === null,
    images,
    filmStock,
    caption,
    camera,
  };
}

export function validateFeedCommentDraft(content: string): string | null {
  const trimmed = content.trim();
  if (trimmed.length === 0) {
    return 'Vui lòng nhập nội dung bình luận trước khi gửi.';
  }
  if (trimmed.length > MAX_FEED_COMMENT_CHARS) {
    return `Bình luận tối đa ${MAX_FEED_COMMENT_CHARS} ký tự.`;
  }
  return null;
}

export function mapCommunityApiError(error: unknown): string {
  if (hasErrorCode(error, ErrorCode.FEED_IMAGE_COUNT_INVALID)) {
    return `Bài đăng ảnh cần từ ${MIN_FEED_IMAGES} đến ${MAX_FEED_IMAGES} ảnh JPEG hoặc PNG (mỗi ảnh tối đa 10 MB).`;
  }
  if (hasErrorCode(error, ErrorCode.FEED_FILM_STOCK_CONFLICT)) {
    return 'Vui lòng chỉ chọn một loại film từ danh mục hoặc nhập tên film thủ công.';
  }
  if (hasErrorCode(error, ErrorCode.FEED_POST_NOT_VISIBLE)) {
    return 'Bài viết này hiện đã bị ẩn hoặc gỡ khỏi bảng tin nên không thể thao tác.';
  }
  const problem = normalizeProblemDetail(error);
  if (problem.status === 401) {
    return 'Vui lòng đăng nhập tài khoản FilmLink để tiếp tục thao tác này.';
  }
  if (problem.status === 403) {
    return 'Bạn không có quyền thực hiện thao tác này trên nội dung cộng đồng.';
  }
  if (problem.status === 404) {
    return 'Không tìm thấy nội dung hoặc nội dung đã bị ẩn/gỡ.';
  }
  return getErrorMessage(error);
}

export type MarkdownBlock =
  | { readonly kind: 'heading'; readonly level: 1 | 2 | 3; readonly text: string }
  | { readonly kind: 'bullet'; readonly text: string }
  | { readonly kind: 'quote'; readonly text: string }
  | { readonly kind: 'code'; readonly text: string }
  | { readonly kind: 'paragraph'; readonly text: string };

function stripInlineMarkdown(text: string): string {
  return text
    .replace(/<[^>]*>/g, '')
    .replace(/\*\*([^*]+)\*\*/g, '$1')
    .replace(/__([^_]+)__/g, '$1')
    .replace(/\*([^*]+)\*/g, '$1')
    .replace(/_([^_]+)_/g, '$1')
    .replace(/`([^`]+)`/g, '$1')
    .replace(/\[([^\]]+)\]\(([^)]+)\)/g, '$1')
    .trim();
}

function parseMarkdownLineBlock(trimmed: string): MarkdownBlock | null {
  const headingMatch = /^(#{1,3})\s+(.+)$/.exec(trimmed);
  if (headingMatch) {
    const level = Math.min(3, Math.max(1, headingMatch[1]?.length ?? 1)) as 1 | 2 | 3;
    const text = stripInlineMarkdown(headingMatch[2] ?? '');
    return text.length > 0 ? { kind: 'heading', level, text } : null;
  }

  if (/^[-*+]\s+/.test(trimmed) || /^\d+\.\s+/.test(trimmed)) {
    const text = stripInlineMarkdown(trimmed.replace(/^([-*+]|\d+\.)\s+/, ''));
    return text.length > 0 ? { kind: 'bullet', text } : null;
  }

  if (trimmed.startsWith('>')) {
    const text = stripInlineMarkdown(trimmed.replace(/^>\s?/, ''));
    return text.length > 0 ? { kind: 'quote', text } : null;
  }

  const text = stripInlineMarkdown(trimmed);
  return text.length > 0 ? { kind: 'paragraph', text } : null;
}

export function parseMarkdownBlocks(markdown: string): readonly MarkdownBlock[] {
  const lines = markdown.replace(/\r\n/g, '\n').split('\n');
  const blocks: MarkdownBlock[] = [];
  let inCodeBlock = false;
  let codeLines: string[] = [];

  for (const rawLine of lines) {
    const trimmed = rawLine.trim();
    if (trimmed.startsWith('```')) {
      if (inCodeBlock && codeLines.length > 0) {
        blocks.push({ kind: 'code', text: codeLines.join('\n') });
        codeLines = [];
      }
      inCodeBlock = !inCodeBlock;
      continue;
    }

    if (inCodeBlock) {
      codeLines.push(rawLine);
      continue;
    }

    if (trimmed.length === 0) {
      continue;
    }

    const parsed = parseMarkdownLineBlock(trimmed);
    if (parsed) {
      blocks.push(parsed);
    }
  }

  if (inCodeBlock && codeLines.length > 0) {
    blocks.push({ kind: 'code', text: codeLines.join('\n') });
  }

  return blocks;
}
