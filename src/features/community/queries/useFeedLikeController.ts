import { useQueryClient } from '@tanstack/react-query';
import { useCallback } from 'react';
import { type FeedLikeResponse, type FeedPostResponse, filmLinkApi } from '@/shared/api';
import { DEFAULT_TOGGLE_DEBOUNCE_MS, useOptimisticToggleBuffer } from '@/shared/hooks';
import { mapCommunityApiError } from '../model/community';
import {
  computeNextLikeSnapshot,
  type FeedLikeSnapshot,
  patchFeedPostAcrossQueryClient,
  patchFeedPostLike,
} from '../model/feed-cache';

export function useFeedLikeController({
  onError,
}: {
  readonly onError: (message: string | null) => void;
}) {
  const queryClient = useQueryClient();
  const buffer = useOptimisticToggleBuffer('feed-like');

  const toggleLike = useCallback(
    (post: FeedPostResponse) => {
      const baseline: FeedLikeSnapshot = {
        likedByMe: post.likedByMe,
        likeCount: post.likeCount,
      };
      const desired = computeNextLikeSnapshot(baseline, !post.likedByMe);
      onError(null);

      buffer.trigger<FeedLikeSnapshot, FeedLikeResponse>({
        entityKey: String(post.id),
        baseline,
        desired,
        debounceMs: DEFAULT_TOGGLE_DEBOUNCE_MS,
        isEqual: (a, b) => a.likedByMe === b.likedByMe,
        applyOptimistic: (next) => {
          patchFeedPostAcrossQueryClient(queryClient, post.id, (item) =>
            patchFeedPostLike(item, next),
          );
        },
        commit: (next) =>
          next.likedByMe ? filmLinkApi.likeFeedPost(post.id) : filmLinkApi.unlikeFeedPost(post.id),
        onCommitted: (result) => {
          patchFeedPostAcrossQueryClient(queryClient, post.id, (item) =>
            patchFeedPostLike(item, {
              likedByMe: result.likedByMe,
              likeCount: result.likeCount,
            }),
          );
        },
        onRollback: (base, error) => {
          patchFeedPostAcrossQueryClient(queryClient, post.id, (item) =>
            patchFeedPostLike(item, base),
          );
          onError(mapCommunityApiError(error));
        },
      });
    },
    [buffer, onError, queryClient],
  );

  return { toggleLike };
}
