import type { QueryClient } from '@tanstack/react-query';
import {
  type ForumAnswerPageResponse,
  type ForumAnswerResponse,
  type ForumThreadResponse,
  type ForumThreadSummaryPageResponse,
  filmLinkQueryKeys,
} from '@/shared/api';
import { Role, type UserAccount } from '@/shared/domain';

export function patchForumThreadAccept(
  thread: ForumThreadResponse,
  acceptedAnswerId: number | null,
): ForumThreadResponse {
  return {
    ...thread,
    acceptedAnswerId,
    hasAcceptedAnswer: acceptedAnswerId !== null,
  };
}

export function patchForumThreadAnswerCount(
  thread: ForumThreadResponse,
  delta: number,
): ForumThreadResponse {
  return {
    ...thread,
    answerCount: Math.max(0, thread.answerCount + delta),
  };
}

function isForumSummaryPage(value: unknown): value is ForumThreadSummaryPageResponse {
  return Boolean(
    value &&
      typeof value === 'object' &&
      Array.isArray((value as ForumThreadSummaryPageResponse).content),
  );
}

function isForumAnswerPage(value: unknown): value is ForumAnswerPageResponse {
  return Boolean(
    value && typeof value === 'object' && Array.isArray((value as ForumAnswerPageResponse).content),
  );
}

export function patchForumSummaryPageAccept(
  page: ForumThreadSummaryPageResponse | undefined,
  threadId: number,
  hasAcceptedAnswer: boolean,
): ForumThreadSummaryPageResponse | undefined {
  if (!page) {
    return page;
  }
  let changed = false;
  const content = page.content.map((item) => {
    if (item.id !== threadId) {
      return item;
    }
    changed = true;
    return { ...item, hasAcceptedAnswer };
  });
  return changed ? { ...page, content } : page;
}

export function patchForumSummaryPageAnswerCount(
  page: ForumThreadSummaryPageResponse | undefined,
  threadId: number,
  delta: number,
): ForumThreadSummaryPageResponse | undefined {
  if (!page) {
    return page;
  }
  let changed = false;
  const content = page.content.map((item) => {
    if (item.id !== threadId) {
      return item;
    }
    changed = true;
    return { ...item, answerCount: Math.max(0, item.answerCount + delta) };
  });
  return changed ? { ...page, content } : page;
}

export function patchForumAnswersAccept(
  page: ForumAnswerPageResponse | undefined,
  acceptedAnswerId: number | null,
): ForumAnswerPageResponse | undefined {
  if (!page) {
    return page;
  }
  let changed = false;
  const content = page.content.map((answer) => {
    const nextAccepted = acceptedAnswerId !== null && answer.id === acceptedAnswerId;
    if (answer.accepted === nextAccepted) {
      return answer;
    }
    changed = true;
    return { ...answer, accepted: nextAccepted };
  });
  return changed ? { ...page, content } : page;
}

export function patchForumAcceptAcrossQueryClient(
  queryClient: QueryClient,
  threadId: number,
  acceptedAnswerId: number | null,
): void {
  const hasAccepted = acceptedAnswerId !== null;
  queryClient.setQueryData<ForumThreadResponse>(
    filmLinkQueryKeys.community.forumThreadDetail(threadId),
    (prev) =>
      prev && prev.id === threadId ? patchForumThreadAccept(prev, acceptedAnswerId) : prev,
  );
  queryClient.setQueriesData({ queryKey: ['community', 'forum', 'answers', threadId] }, (prev) =>
    isForumAnswerPage(prev) ? patchForumAnswersAccept(prev, acceptedAnswerId) : prev,
  );
  queryClient.setQueriesData({ queryKey: ['community', 'forum', 'list'] }, (prev) =>
    isForumSummaryPage(prev) ? patchForumSummaryPageAccept(prev, threadId, hasAccepted) : prev,
  );
  queryClient.setQueriesData(
    { queryKey: filmLinkQueryKeys.community.myForumThreadsRoot },
    (prev) =>
      isForumSummaryPage(prev) ? patchForumSummaryPageAccept(prev, threadId, hasAccepted) : prev,
  );
}

export function patchForumAnswerCountAcrossQueryClient(
  queryClient: QueryClient,
  threadId: number,
  delta: number,
): void {
  queryClient.setQueryData<ForumThreadResponse>(
    filmLinkQueryKeys.community.forumThreadDetail(threadId),
    (prev) => (prev && prev.id === threadId ? patchForumThreadAnswerCount(prev, delta) : prev),
  );
  queryClient.setQueriesData({ queryKey: ['community', 'forum', 'list'] }, (prev) =>
    isForumSummaryPage(prev) ? patchForumSummaryPageAnswerCount(prev, threadId, delta) : prev,
  );
  queryClient.setQueriesData(
    { queryKey: filmLinkQueryKeys.community.myForumThreadsRoot },
    (prev) =>
      isForumSummaryPage(prev) ? patchForumSummaryPageAnswerCount(prev, threadId, delta) : prev,
  );
}

export function buildOptimisticForumAnswer(
  tempId: number,
  content: string,
  user: UserAccount,
  nowIso = new Date().toISOString(),
): ForumAnswerResponse {
  const parsedAccountId = Number(user.id);
  const safeAccountId =
    Number.isInteger(parsedAccountId) && parsedAccountId > 0 ? parsedAccountId : 1;
  return {
    id: tempId,
    author: {
      accountId: safeAccountId,
      displayName: user.fullName || 'Bạn',
      avatarUrl: user.avatarUrl ?? null,
      role: user.role,
      expert: user.role === Role.PHOTOGRAPHY_EXPERT,
    },
    content,
    accepted: false,
    createdAt: nowIso,
    updatedAt: nowIso,
    editable: false,
    deletable: false,
  };
}

export function appendForumAnswerToPage(
  page: ForumAnswerPageResponse | undefined,
  answer: ForumAnswerResponse,
): ForumAnswerPageResponse | undefined {
  if (!page) {
    return page;
  }
  return {
    ...page,
    content: [...page.content, answer],
    totalElements: page.totalElements + 1,
  };
}

export function replaceForumAnswerInPage(
  page: ForumAnswerPageResponse | undefined,
  targetId: number,
  real: ForumAnswerResponse,
): ForumAnswerPageResponse | undefined {
  if (!page) {
    return page;
  }
  let found = false;
  const content = page.content.map((item) => {
    if (item.id === targetId) {
      found = true;
      return real;
    }
    return item;
  });
  return found ? { ...page, content } : page;
}

export function updateForumAnswerInPage(
  page: ForumAnswerPageResponse | undefined,
  answerId: number,
  contentText: string,
  updatedAt = new Date().toISOString(),
): ForumAnswerPageResponse | undefined {
  if (!page) {
    return page;
  }
  let found = false;
  const content = page.content.map((item) => {
    if (item.id === answerId) {
      found = true;
      return { ...item, content: contentText, updatedAt };
    }
    return item;
  });
  return found ? { ...page, content } : page;
}

export function removeForumAnswerFromPage(
  page: ForumAnswerPageResponse | undefined,
  answerId: number,
): ForumAnswerPageResponse | undefined {
  if (!page) {
    return page;
  }
  const content = page.content.filter((item) => item.id !== answerId);
  if (content.length === page.content.length) {
    return page;
  }
  return {
    ...page,
    content,
    totalElements: Math.max(0, page.totalElements - 1),
  };
}
