import { ArticleStatus } from '../enums';

export const MIN_EXPERT_PORTFOLIO_URLS = 1;
export const MAX_EXPERT_PORTFOLIO_URLS = 3;
export const MAX_EXPERT_PORTFOLIO_TOTAL_CHARS = 500;
export const MIN_EXPERT_EXPERIENCE_CHARS = 50;
export const MAX_EXPERT_EXPERIENCE_CHARS = 2000;
export const MIN_EXPERT_ARTICLE_TITLE_CHARS = 10;
export const MAX_EXPERT_ARTICLE_TITLE_CHARS = 200;
export const MIN_EXPERT_ARTICLE_CONTENT_CHARS = 100;
export const MAX_EXPERT_ARTICLE_CONTENT_CHARS = 30_000;

export function isValidExpertHttpUrl(value: string): boolean {
  const trimmed = value.trim();
  if (!trimmed) {
    return false;
  }
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

export function sumExpertPortfolioUrlChars(urls: readonly string[]): number {
  return urls.reduce((total, item) => total + item.trim().length, 0);
}

export function validateExpertApplicationExperience(experience: string): string | null {
  const length = experience.trim().length;
  if (length < MIN_EXPERT_EXPERIENCE_CHARS) {
    return `Kinh nghiệm thực hành cần tối thiểu ${MIN_EXPERT_EXPERIENCE_CHARS} ký tự.`;
  }
  if (length > MAX_EXPERT_EXPERIENCE_CHARS) {
    return `Kinh nghiệm thực hành tối đa ${MAX_EXPERT_EXPERIENCE_CHARS} ký tự.`;
  }
  return null;
}

export function validateExpertPortfolioUrls(urls: readonly string[]): string | null {
  const nonEmpty = urls.map((item) => item.trim()).filter((item) => item.length > 0);
  if (nonEmpty.length < MIN_EXPERT_PORTFOLIO_URLS) {
    return 'Link Portfolio phải bắt đầu bằng https và có ít nhất 1 liên kết.';
  }
  if (nonEmpty.length > MAX_EXPERT_PORTFOLIO_URLS) {
    return `Chỉ được gửi tối đa ${MAX_EXPERT_PORTFOLIO_URLS} link Portfolio.`;
  }
  const hasInvalid = nonEmpty.some((url) => !isValidExpertHttpUrl(url));
  if (hasInvalid) {
    return 'Mỗi link Portfolio phải là URL hợp lệ bắt đầu bằng https hoặc http.';
  }
  if (sumExpertPortfolioUrlChars(nonEmpty) > MAX_EXPERT_PORTFOLIO_TOTAL_CHARS) {
    return `Tổng độ dài các link Portfolio tối đa ${MAX_EXPERT_PORTFOLIO_TOTAL_CHARS} ký tự.`;
  }
  return null;
}

export function validateForumReplyContent(content: string): string | null {
  if (!content.trim()) {
    return 'Vui lòng nhập nội dung câu trả lời trước khi gửi.';
  }
  return null;
}

export function getArticleStatusBadgeMeta(status: ArticleStatus): {
  readonly label: string;
  readonly tone: 'success' | 'warning' | 'info';
} {
  switch (status) {
    case ArticleStatus.KB_APPROVED:
      return { label: 'Đã tích hợp AI Knowledge Base', tone: 'success' };
    case ArticleStatus.KB_PENDING:
      return { label: 'Chờ duyệt Knowledge Base', tone: 'warning' };
    default:
      return { label: 'Đã xuất bản cộng đồng', tone: 'info' };
  }
}
