import { useQuery } from '@tanstack/react-query';
import { filmLinkApi, filmLinkQueryKeys } from '@/shared/api';
import type { buildRecommendationParams } from '../model/lab-recommendations';

export const LAB_RECOMMENDATIONS_STALE_TIME_MS = 60_000;
export const LAB_RECOMMENDATION_CRITERIA_STALE_TIME_MS = 60 * 60 * 1000;

export function useLabRecommendationsQuery({
  params,
  enabled,
}: {
  readonly params: ReturnType<typeof buildRecommendationParams>;
  readonly enabled: boolean;
}) {
  return useQuery({
    queryKey: filmLinkQueryKeys.ai.labRecommendations(params),
    queryFn: () => filmLinkApi.fetchLabRecommendations(params),
    enabled,
    staleTime: LAB_RECOMMENDATIONS_STALE_TIME_MS,
  });
}

export function useLabRecommendationCriteriaQuery(enabled: boolean) {
  return useQuery({
    queryKey: filmLinkQueryKeys.ai.labRecommendationCriteria(),
    queryFn: filmLinkApi.fetchLabRecommendationCriteria,
    enabled,
    staleTime: LAB_RECOMMENDATION_CRITERIA_STALE_TIME_MS,
  });
}
