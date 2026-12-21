import { useQuery } from '@tanstack/react-query';
import { filmLinkApi, filmLinkQueryKeys } from '@/shared/api';

export const LAB_REVIEWS_PAGE_SIZE = 10;

export function useLabReviewsQueries({
  labId,
  rating,
  page,
  visible,
}: {
  readonly labId: number;
  readonly rating: number | undefined;
  readonly page: number;
  readonly visible: boolean;
}) {
  const summaryQuery = useQuery({
    queryKey: filmLinkQueryKeys.reviews.publicLabSummary(labId),
    queryFn: () => filmLinkApi.fetchPublicLabReviewSummary(labId),
    enabled: visible && labId > 0,
  });

  const reviewsQuery = useQuery({
    queryKey: filmLinkQueryKeys.reviews.publicLabList(labId, {
      rating,
      page,
      size: LAB_REVIEWS_PAGE_SIZE,
    }),
    queryFn: () =>
      filmLinkApi.fetchPublicLabReviews(labId, {
        rating,
        page,
        size: LAB_REVIEWS_PAGE_SIZE,
      }),
    enabled: visible && labId > 0,
  });

  return { summaryQuery, reviewsQuery };
}
