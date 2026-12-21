import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { filmLinkApi, filmLinkQueryKeys } from '@/shared/api';
import type { PickedNegativeAsset } from '@/shared/lib';
import { mapLabReviewApiError } from '../model/review';

export function buildReviewInvalidationKeys(orderId: number) {
  return [
    filmLinkQueryKeys.reviews.byOrder(orderId),
    filmLinkQueryKeys.reviews.mine(),
    filmLinkQueryKeys.reviews.all,
  ] as const;
}

export function useOrderReviewQueries({
  orderId,
  enabled,
  onCreated,
  onUpdated,
  onError,
}: {
  readonly orderId: number;
  readonly enabled: boolean;
  readonly onCreated: () => void;
  readonly onUpdated: () => void;
  readonly onError: (message: string) => void;
}) {
  const queryClient = useQueryClient();

  const reviewQuery = useQuery({
    queryKey: filmLinkQueryKeys.reviews.byOrder(orderId),
    queryFn: () => filmLinkApi.fetchOrderReview(orderId),
    enabled,
  });

  const invalidateReviews = async () => {
    const keys = buildReviewInvalidationKeys(orderId);
    await Promise.all(keys.map((queryKey) => queryClient.invalidateQueries({ queryKey })));
  };

  const createMutation = useMutation({
    mutationFn: (input: {
      readonly rating: number;
      readonly content: string;
      readonly photos: readonly PickedNegativeAsset[];
    }) =>
      filmLinkApi.createOrderReview(
        orderId,
        { rating: input.rating, content: input.content },
        input.photos.map((photo) => ({
          uri: photo.uri,
          name: photo.name,
          type: photo.mimeType,
          ...(photo.blob ? { blob: photo.blob } : {}),
        })),
      ),
    onSuccess: async () => {
      onCreated();
      await invalidateReviews();
    },
    onError: (error) => onError(mapLabReviewApiError(error)),
  });

  const updateMutation = useMutation({
    mutationFn: (input: {
      readonly reviewId: number;
      readonly rating: number;
      readonly content: string;
      readonly keepPhotoIds: readonly number[];
      readonly photos: readonly PickedNegativeAsset[];
    }) =>
      filmLinkApi.updateLabReview(
        input.reviewId,
        { rating: input.rating, content: input.content, keepPhotoIds: [...input.keepPhotoIds] },
        input.photos.map((photo) => ({
          uri: photo.uri,
          name: photo.name,
          type: photo.mimeType,
          ...(photo.blob ? { blob: photo.blob } : {}),
        })),
      ),
    onSuccess: async () => {
      onUpdated();
      await invalidateReviews();
    },
    onError: (error) => onError(mapLabReviewApiError(error)),
  });

  return {
    reviewQuery,
    createMutation,
    updateMutation,
    isPending: createMutation.isPending || updateMutation.isPending,
  };
}
