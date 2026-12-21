import { useMutation, useQuery } from '@tanstack/react-query';
import { CATALOG_STALE_TIME_MS, filmLinkApi, filmLinkQueryKeys } from '@/shared/api';

export const PROFILE_PROMPT_MAX_LENGTH = 300;

export function useScanPrintProfileQueries({
  labId,
  visible,
}: {
  readonly labId: number;
  readonly visible: boolean;
}) {
  const rangesQuery = useQuery({
    queryKey: filmLinkQueryKeys.ai.scanPrintProfileRanges(),
    queryFn: () => filmLinkApi.fetchScanPrintProfileRanges(),
    enabled: visible,
    staleTime: CATALOG_STALE_TIME_MS,
  });

  const suggestMutation = useMutation({
    mutationFn: (description: string) =>
      filmLinkApi.suggestScanPrintProfile({ filmLabId: labId, description }),
  });

  return { rangesQuery, suggestMutation };
}
