import type { QueryClient } from '@tanstack/react-query';
import {
  type FeedCommentPageResponse,
  type FeedCommentResponse,
  type FeedPostPageResponse,
  type FeedPostResponse,
  filmLinkQueryKeys,
} from '@/shared/api';
import type { UserAccount } from '@/shared/domain';

export type FeedLikeSnapshot = {
  readonly likedByMe: boolean;
  readonly likeCount: number;
};

export function computeNextLikeSnapshot(
  current: FeedLikeSnapshot,
  nextLiked: boolean,
): FeedLikeSnapshot {
  if (current.likedByMe === nextLiked) {
    return current;
  }
  const delta = nextLiked ? 1 : -1;
  return {
    likedByMe: nextLiked,
    likeCount: Math.max(0, current.likeCount + delta),
  };
}

export function patchFeedPostLike(
  post: FeedPostResponse,
  next: FeedLikeSnapshot,
): FeedPostResponse {
  return {
    ...post,
    likedByMe: next.likedByMe,
    likeCount: Math.max(0, next.likeCount),
  };
}

export function patchFeedPostCommentCount(post: FeedPostResponse, delta: number): FeedPostResponse {
  return {
    ...post,
    commentCount: Math.max(0, post.commentCount + delta),
  };
}

function isFeedPostPage(value: unknown): value is FeedPostPageResponse {
  return Boolean(
    value && typeof value === 'object' && Array.isArray((value as FeedPostPageResponse).content),
  );
}

function patchFeedPostPage(
  page: unknown,
  postId: number,
  updater: (post: FeedPostResponse) => FeedPostResponse,
): unknown {
  if (!isFeedPostPage(page)) {
    return page;
  }
  let changed = false;
  const content = page.content.map((post) => {
    if (post.id !== postId) {
      return post;
    }
    changed = true;
    return updater(post);
  });
  return changed ? { ...page, content } : page;
}

export function patchFeedPostPageLike(
  page: FeedPostPageResponse | undefined,
  postId: number,
  next: FeedLikeSnapshot,
): FeedPostPageResponse | undefined {
  if (!page) {
    return page;
  }
  return patchFeedPostPage(page, postId, (post) =>
    patchFeedPostLike(post, next),
  ) as FeedPostPageResponse;
}

export function patchFeedPostPageCommentCount(
  page: FeedPostPageResponse | undefined,
  postId: number,
  delta: number,
): FeedPostPageResponse | undefined {
  if (!page) {
    return page;
  }
  return patchFeedPostPage(page, postId, (post) =>
    patchFeedPostCommentCount(post, delta),
  ) as FeedPostPageResponse;
}

export function patchFeedPostAcrossQueryClient(
  queryClient: QueryClient,
  postId: number,
  updater: (post: FeedPostResponse) => FeedPostResponse,
): void {
  queryClient.setQueryData<FeedPostResponse>(
    filmLinkQueryKeys.community.feedDetail(postId),
    (prev) => (prev && prev.id === postId ? updater(prev) : prev),
  );

  queryClient.setQueriesData({ queryKey: ['community', 'feed', 'list'] }, (prev) =>
    patchFeedPostPage(prev, postId, updater),
  );

  queryClient.setQueriesData({ queryKey: filmLinkQueryKeys.community.myFeedRoot }, (prev) =>
    patchFeedPostPage(prev, postId, updater),
  );

  queryClient.setQueriesData({ queryKey: ['community', 'feed', 'lab'] }, (prev) =>
    patchFeedPostPage(prev, postId, updater),
  );

  queryClient.setQueriesData(
    {
      queryKey: ['community', 'public-profile'],
      predicate: (query) => query.queryKey[3] === 'posts',
    },
    (prev) => patchFeedPostPage(prev, postId, updater),
  );
}

export function buildOptimisticFeedComment(
  tempId: number,
  content: string,
  user: UserAccount,
  createdAt = new Date().toISOString(),
): FeedCommentResponse {
  const parsedAccountId = Number(user.id);
  const safeAccountId =
    Number.isInteger(parsedAccountId) && parsedAccountId > 0 ? parsedAccountId : undefined;
  return {
    id: tempId,
    author: {
      ...(safeAccountId ? { accountId: safeAccountId } : {}),
      displayName: user.fullName || 'Bạn',
      avatarUrl: user.avatarUrl ?? null,
      role: user.role,
    },
    content,
    createdAt,
    deletable: false,
  };
}

export function appendCommentToPage(
  page: FeedCommentPageResponse | undefined,
  comment: FeedCommentResponse,
): FeedCommentPageResponse | undefined {
  if (!page) {
    return page;
  }
  return {
    ...page,
    content: [...page.content, comment],
    totalElements: page.totalElements + 1,
  };
}

export function replaceCommentInPage(
  page: FeedCommentPageResponse | undefined,
  tempId: number,
  real: FeedCommentResponse,
): FeedCommentPageResponse | undefined {
  if (!page) {
    return page;
  }
  let found = false;
  const content = page.content.map((item) => {
    if (item.id === tempId) {
      found = true;
      return real;
    }
    return item;
  });
  return found ? { ...page, content } : page;
}

export function removeCommentFromPage(
  page: FeedCommentPageResponse | undefined,
  commentId: number,
): FeedCommentPageResponse | undefined {
  if (!page) {
    return page;
  }
  const content = page.content.filter((item) => item.id !== commentId);
  if (content.length === page.content.length) {
    return page;
  }
  return {
    ...page,
    content,
    totalElements: Math.max(0, page.totalElements - 1),
  };
}
