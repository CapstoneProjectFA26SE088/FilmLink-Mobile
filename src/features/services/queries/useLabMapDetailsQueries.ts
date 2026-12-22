import { useQueries } from '@tanstack/react-query';
import { useMemo } from 'react';
import {
  filmLinkApi,
  filmLinkQueryKeys,
  type PublicFilmLabResponse,
  type PublicFilmLabSummaryResponse,
  SIGNED_URL_STALE_TIME_MS,
} from '@/shared/api';

export function useLabMapDetailsQueries({
  labs,
  enabled,
}: {
  readonly labs: readonly PublicFilmLabSummaryResponse[];
  readonly enabled: boolean;
}) {
  const queries = useQueries({
    queries: labs.map((lab) => ({
      queryKey: filmLinkQueryKeys.labs.detail(lab.id),
      queryFn: () => filmLinkApi.fetchPublicFilmLabDetail(lab.id),
      enabled,
      staleTime: SIGNED_URL_STALE_TIME_MS,
    })),
  });

  const isLoading = enabled && queries.some((query) => query.isLoading);

  const detailsById = useMemo(() => {
    const map = new Map<number, PublicFilmLabResponse>();
    for (const query of queries) {
      if (query.data) {
        map.set(query.data.id, query.data);
      }
    }
    return map;
  }, [queries]);

  return { detailsById, isLoading };
}
