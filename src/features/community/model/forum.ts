import { z } from 'zod';
import { ErrorCode, FORUM_TOPIC_LABELS, FORUM_TOPIC_ORDER, ForumTopic } from '@/shared/domain';
import { hasErrorCode } from '@/shared/lib';
import type { FilterChipOption } from '@/shared/ui';
import { mapCommunityApiError } from './community';

export const MIN_FORUM_TITLE_CHARS = 10;
export const MAX_FORUM_TITLE_CHARS = 200;
export const MAX_FORUM_CONTENT_CHARS = 5000;
export const MAX_FORUM_SEARCH_CHARS = 100;

export type ForumTopicFilter = 'all' | ForumTopic;
export type ForumScopeFilter = 'public' | 'mine';

export const FORUM_TOPIC_OPTIONS: readonly FilterChipOption<ForumTopic>[] = FORUM_TOPIC_ORDER.map(
  (topic) => ({
    value: topic,
    label: FORUM_TOPIC_LABELS[topic],
  }),
);

export const FORUM_TOPIC_FILTER_OPTIONS: readonly FilterChipOption<ForumTopicFilter>[] = [
  { value: 'all', label: 'Tất cả chủ đề' },
  ...FORUM_TOPIC_OPTIONS,
];

export const ForumThreadDraftSchema = z.object({
  title: z.string(),
  content: z.string(),
  topic: z.enum(ForumTopic),
});
export type ForumThreadDraft = z.infer<typeof ForumThreadDraftSchema>;

export const INITIAL_FORUM_THREAD_DRAFT: ForumThreadDraft = {
  title: '',
  content: '',
  topic: ForumTopic.FILM_STOCK,
};

export function isForumThreadDraftEmpty(draft: ForumThreadDraft): boolean {
  return draft.title.trim().length === 0 && draft.content.trim().length === 0;
}

export function getForumTopicLabel(topic: ForumTopic): string {
  return FORUM_TOPIC_LABELS[topic];
}

export function validateForumThreadInput(input: {
  readonly title: string;
  readonly content: string;
}): { readonly titleError: string | null; readonly contentError: string | null } {
  const trimmedTitle = input.title.trim();
  const trimmedContent = input.content.trim();
  let titleError: string | null = null;
  if (trimmedTitle.length < MIN_FORUM_TITLE_CHARS) {
    titleError = `Tiêu đề tối thiểu ${MIN_FORUM_TITLE_CHARS} ký tự.`;
  } else if (trimmedTitle.length > MAX_FORUM_TITLE_CHARS) {
    titleError = `Tiêu đề tối đa ${MAX_FORUM_TITLE_CHARS} ký tự.`;
  }

  let contentError: string | null = null;
  if (trimmedContent.length === 0) {
    contentError = 'Vui lòng nhập nội dung câu hỏi.';
  } else if (trimmedContent.length > MAX_FORUM_CONTENT_CHARS) {
    contentError = `Nội dung tối đa ${MAX_FORUM_CONTENT_CHARS} ký tự.`;
  }

  return { titleError, contentError };
}

export function validateForumAnswerInput(content: string): string | null {
  const trimmed = content.trim();
  if (trimmed.length === 0) {
    return 'Vui lòng nhập nội dung câu trả lời.';
  }
  if (trimmed.length > MAX_FORUM_CONTENT_CHARS) {
    return `Câu trả lời tối đa ${MAX_FORUM_CONTENT_CHARS} ký tự.`;
  }
  return null;
}

const FORUM_ERROR_MESSAGES: readonly (readonly [ErrorCode, string])[] = [
  [
    ErrorCode.FORUM_THREAD_LOCKED,
    'Chủ đề này đã bị khóa nên không thể chỉnh sửa hoặc gửi thêm câu trả lời. Nội dung nháp của bạn vẫn được giữ lại.',
  ],
  [
    ErrorCode.FORUM_CONTENT_NOT_VISIBLE,
    'Nội dung đang tạm ẩn do kiểm duyệt nên hiện chưa thể chỉnh sửa.',
  ],
  [ErrorCode.FORUM_THREAD_NOT_FOUND, 'Không tìm thấy chủ đề hoặc chủ đề đã bị gỡ.'],
  [ErrorCode.FORUM_ANSWER_NOT_FOUND, 'Không tìm thấy câu trả lời hoặc câu trả lời đã bị gỡ.'],
  [
    ErrorCode.FORUM_ANSWER_NOT_ACCEPTABLE,
    'Không thể chọn câu trả lời này (chỉ chọn câu trả lời đang hiển thị của người khác).',
  ],
  [ErrorCode.ACCOUNT_SUSPENDED, 'Tài khoản của bạn đang bị tạm đình chỉ.'],
];

export function mapForumApiError(error: unknown): string {
  for (const [code, message] of FORUM_ERROR_MESSAGES) {
    if (hasErrorCode(error, code)) {
      return message;
    }
  }
  return mapCommunityApiError(error);
}
