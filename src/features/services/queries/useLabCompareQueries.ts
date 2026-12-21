import { useQuery, useQueryClient } from '@tanstack/react-query';
import {
  filmLinkApi,
  filmLinkQueryKeys,
  type PublicFilmLabResponse,
  SIGNED_URL_STALE_TIME_MS,
} from '@/shared/api';

export function useLabCompareQuery({
  ids,
  coords,
}: {
  readonly ids: readonly number[];
  readonly coords: { readonly lat: number; readonly lng: number } | null;
}) {
  return useQuery({
    queryKey: filmLinkQueryKeys.labs.compare(ids, coords ?? undefined),
    queryFn: () =>
      filmLinkApi.comparePublicFilmLabs({
        ids: [...ids],
        ...(coords ? { lat: coords.lat, lng: coords.lng } : {}),
      }),
    staleTime: SIGNED_URL_STALE_TIME_MS,
  });
}

export function useFetchLabDetailForCompare() {
  const queryClient = useQueryClient();
  return (labId: number): Promise<PublicFilmLabResponse> =>
    queryClient.fetchQuery({
      queryKey: filmLinkQueryKeys.labs.detail(labId),
      queryFn: () => filmLinkApi.fetchPublicFilmLabDetail(labId),
      staleTime: SIGNED_URL_STALE_TIME_MS,
    });
}
