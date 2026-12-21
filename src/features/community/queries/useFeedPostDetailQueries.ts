import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { type FeedPostResponse, filmLinkApi, filmLinkQueryKeys } from '@/shared/api';
import { mapCommunityApiError } from '../model/community';

export const FEED_COMMENTS_PAGE_SIZE = 20;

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
  onCommentCreated,
  onActionError,
}: {
  readonly postId: number;
  readonly initialPost?: FeedPostResponse | null;
  readonly page: number;
  readonly onCommentCreated: () => void;
  readonly onActionError: (message: string | null) => void;
}) {
  const queryClient = useQueryClient();

  const detailQuery = useQuery({
    queryKey: filmLinkQueryKeys.community.feedDetail(postId),
    queryFn: () => filmLinkApi.fetchPublicFeedPostDetail(postId),
    enabled: postId > 0,
    initialData: initialPost ?? undefined,
  });

  const commentsQuery = useQuery({
    queryKey: filmLinkQueryKeys.community.comments(postId, { page, size: FEED_COMMENTS_PAGE_SIZE }),
    queryFn: () =>
      filmLinkApi.fetchPublicFeedComments(postId, { page, size: FEED_COMMENTS_PAGE_SIZE }),
    enabled: postId > 0,
  });

  const invalidatePostAndComments = async () => {
    onActionError(null);
    const keys = buildFeedPostInvalidationKeys(postId, page);
    await Promise.all(keys.map((queryKey) => queryClient.invalidateQueries({ queryKey })));
  };

  const likeMutation = useMutation({
    mutationFn: (target: FeedPostResponse) =>
      target.likedByMe
        ? filmLinkApi.unlikeFeedPost(target.id)
        : filmLinkApi.likeFeedPost(target.id),
    onSuccess: invalidatePostAndComments,
    onError: (error) => onActionError(mapCommunityApiError(error)),
  });

  const addCommentMutation = useMutation({
    mutationFn: (content: string) => filmLinkApi.createFeedComment(postId, { content }),
    onSuccess: async () => {
      onCommentCreated();
      await invalidatePostAndComments();
    },
    onError: (error) => onActionError(mapCommunityApiError(error)),
  });

  const deleteCommentMutation = useMutation({
    mutationFn: (commentId: number) => filmLinkApi.deleteFeedComment(commentId),
    onSuccess: invalidatePostAndComments,
    onError: (error) => onActionError(mapCommunityApiError(error)),
  });

  return {
    detailQuery,
    commentsQuery,
    likeMutation,
    addCommentMutation,
    deleteCommentMutation,
  };
}
