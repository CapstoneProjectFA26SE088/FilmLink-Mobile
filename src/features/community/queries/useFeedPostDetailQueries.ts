import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  type FeedCommentPageResponse,
  type FeedPostResponse,
  filmLinkApi,
  filmLinkQueryKeys,
} from '@/shared/api';
import { authStore } from '@/shared/domain';
import {
  ApiError,
  createNetworkProblem,
  createOptimisticIdGenerator,
  isNetworkOnline,
} from '@/shared/lib';
import { mapCommunityApiError } from '../model/community';
import {
  appendCommentToPage,
  buildOptimisticFeedComment,
  patchFeedPostAcrossQueryClient,
  patchFeedPostCommentCount,
  removeCommentFromPage,
  replaceCommentInPage,
} from '../model/feed-cache';
import { useFeedLikeController } from './useFeedLikeController';

export const FEED_COMMENTS_PAGE_SIZE = 20;

const nextOptimisticCommentId = createOptimisticIdGenerator();

export function buildFeedPostInvalidationKeys(postId: number, page: number) {
  return [
    filmLinkQueryKeys.community.comments(postId, { page, size: FEED_COMMENTS_PAGE_SIZE }),
    filmLinkQueryKeys.community.feedDetail(postId),
    filmLinkQueryKeys.community.all,
  ] as const;
}

export function useFeedPostDetailQueries({
  postId,
  initialPost,
  page,
  onCommentStarted,
  onCommentRestore,
  onCommentCreated,
  onActionError,
}: {
  readonly postId: number;
  readonly initialPost?: FeedPostResponse | null;
  readonly page: number;
  readonly onCommentStarted?: () => void;
  readonly onCommentRestore?: (content: string) => void;
  readonly onCommentCreated?: () => void;
  readonly onActionError: (message: string | null) => void;
}) {
  const queryClient = useQueryClient();
  const commentsKey = filmLinkQueryKeys.community.comments(postId, {
    page,
    size: FEED_COMMENTS_PAGE_SIZE,
  });

  const detailQuery = useQuery({
    queryKey: filmLinkQueryKeys.community.feedDetail(postId),
    queryFn: () => filmLinkApi.fetchPublicFeedPostDetail(postId),
    enabled: postId > 0,
    initialData: initialPost ?? undefined,
  });

  const commentsQuery = useQuery({
    queryKey: commentsKey,
    queryFn: () =>
      filmLinkApi.fetchPublicFeedComments(postId, { page, size: FEED_COMMENTS_PAGE_SIZE }),
    enabled: postId > 0,
  });

  const { toggleLike } = useFeedLikeController({ onError: onActionError });

  const addCommentMutation = useMutation({
    mutationFn: (content: string) => {
      if (!isNetworkOnline()) {
        throw new ApiError(
          createNetworkProblem('Không có kết nối mạng. Không thể gửi bình luận lúc này.'),
          'offline',
        );
      }
      return filmLinkApi.createFeedComment(postId, { content });
    },
    onMutate: async (content) => {
      onActionError(null);
      await queryClient.cancelQueries({ queryKey: commentsKey });
      const previousComments = queryClient.getQueryData<FeedCommentPageResponse>(commentsKey);
      const user = authStore.getState().user;
      const tempId = nextOptimisticCommentId();
      const insertedOnCurrentPage = !previousComments?.hasNext;

      if (user && insertedOnCurrentPage) {
        const optimisticComment = buildOptimisticFeedComment(tempId, content, user);
        queryClient.setQueryData<FeedCommentPageResponse>(commentsKey, (prev) =>
          appendCommentToPage(prev, optimisticComment),
        );
      }

      patchFeedPostAcrossQueryClient(queryClient, postId, (post) =>
        patchFeedPostCommentCount(post, 1),
      );
      onCommentStarted?.();

      return { tempId, previousComments, insertedOnCurrentPage };
    },
    onSuccess: (serverComment, _vars, context) => {
      if (context?.insertedOnCurrentPage) {
        queryClient.setQueryData<FeedCommentPageResponse>(commentsKey, (prev) =>
          replaceCommentInPage(prev, context.tempId, serverComment),
        );
      } else {
        void queryClient.invalidateQueries({
          queryKey: ['community', 'feed', 'comments', postId],
        });
      }
      onCommentCreated?.();
    },
    onError: (error, content, context) => {
      if (context?.previousComments !== undefined) {
        queryClient.setQueryData(commentsKey, context.previousComments);
      }
      patchFeedPostAcrossQueryClient(queryClient, postId, (post) =>
        patchFeedPostCommentCount(post, -1),
      );
      onCommentRestore?.(content);
      onActionError(mapCommunityApiError(error));
    },
  });

  const deleteCommentMutation = useMutation({
    mutationFn: (commentId: number) => {
      if (!isNetworkOnline()) {
        throw new ApiError(
          createNetworkProblem('Không có kết nối mạng. Không thể xóa bình luận lúc này.'),
          'offline',
        );
      }
      return filmLinkApi.deleteFeedComment(commentId);
    },
    onMutate: async (commentId) => {
      onActionError(null);
      await queryClient.cancelQueries({ queryKey: commentsKey });
      const previousComments = queryClient.getQueryData<FeedCommentPageResponse>(commentsKey);
      queryClient.setQueryData<FeedCommentPageResponse>(commentsKey, (prev) =>
        removeCommentFromPage(prev, commentId),
      );
      patchFeedPostAcrossQueryClient(queryClient, postId, (post) =>
        patchFeedPostCommentCount(post, -1),
      );
      return { previousComments };
    },
    onSuccess: () => {
      const updated = queryClient.getQueryData<FeedCommentPageResponse>(commentsKey);
      if (updated && updated.content.length === 0 && page > 0) {
        void queryClient.invalidateQueries({ queryKey: commentsKey });
      }
    },
    onError: (error, _commentId, context) => {
      if (context?.previousComments !== undefined) {
        queryClient.setQueryData(commentsKey, context.previousComments);
      }
      patchFeedPostAcrossQueryClient(queryClient, postId, (post) =>
        patchFeedPostCommentCount(post, 1),
      );
      onActionError(mapCommunityApiError(error));
    },
  });

  return {
    detailQuery,
    commentsQuery,
    toggleLike,
    addCommentMutation,
    deleteCommentMutation,
  };
}
