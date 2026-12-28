import { QueryClient } from '@tanstack/react-query';
import { isNetworkError, normalizeProblemDetail } from '@/shared/lib';
import { filmLinkQueryKeys } from './query-keys';

export const PRIVATE_QUERY_ROOTS = [
  filmLinkQueryKeys.accounts.all,
  filmLinkQueryKeys.ai.all,
  filmLinkQueryKeys.expert.all,
  filmLinkQueryKeys.moderation.all,
  filmLinkQueryKeys.complaints.all,
  filmLinkQueryKeys.orders.all,
  filmLinkQueryKeys.archive.all,
  filmLinkQueryKeys.chatbot.all,
  filmLinkQueryKeys.consignmentPrivate.all,
  filmLinkQueryKeys.negativePreview.all,
  filmLinkQueryKeys.notifications.all,
  filmLinkQueryKeys.payments.all,
  filmLinkQueryKeys.payoutAccount.all,
  filmLinkQueryKeys.payouts.all,
  filmLinkQueryKeys.transactions.all,
  filmLinkQueryKeys.community.myFeedRoot,
  filmLinkQueryKeys.community.myForumThreadsRoot,
  filmLinkQueryKeys.reviews.byOrderRoot,
  filmLinkQueryKeys.reviews.mineRoot,
] as const;

export function purgePrivateQueryCache(queryClient: QueryClient | undefined): void {
  if (!queryClient) {
    return;
  }
  for (const queryKey of PRIVATE_QUERY_ROOTS) {
    queryClient.removeQueries({ queryKey });
  }
}

export const MAX_QUERY_RETRIES = 2;
export const DEFAULT_STALE_TIME_MS = 30_000;
export const DEFAULT_GC_TIME_MS = 5 * 60 * 1000;
export const NON_RETRYABLE_STATUSES: ReadonlySet<number> = new Set([
  400, 401, 403, 404, 409, 413, 422, 429,
]);

export function shouldRetryQuery(failureCount: number, error: unknown): boolean {
  if (failureCount >= MAX_QUERY_RETRIES) {
    return false;
  }
  if (isNetworkError(error)) {
    return true;
  }
  return !NON_RETRYABLE_STATUSES.has(normalizeProblemDetail(error).status);
}

export function createQueryClient(): QueryClient {
  return new QueryClient({
    defaultOptions: {
      queries: {
        retry: shouldRetryQuery,
        staleTime: DEFAULT_STALE_TIME_MS,
        gcTime: DEFAULT_GC_TIME_MS,
        refetchOnWindowFocus: true,
        refetchOnReconnect: true,
      },
      mutations: { retry: 0 },
    },
  });
}
