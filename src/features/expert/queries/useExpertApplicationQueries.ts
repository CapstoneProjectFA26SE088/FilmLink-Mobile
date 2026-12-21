import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  type ExpertApplicationResponse,
  filmLinkApi,
  filmLinkQueryKeys,
  type SubmitExpertApplicationRequest,
  sessionManager,
} from '@/shared/api';
import { setAuthUser } from '@/shared/domain';
import { accountResponseToUser } from '@/shared/hooks';
import { normalizeProblemDetail } from '@/shared/lib';
import { classifyExpertApplicationError } from '../model/expert';

type ExpertApplicationErrorClassification = ReturnType<typeof classifyExpertApplicationError>;

export async function fetchMyExpertApplicationOrNull(): Promise<ExpertApplicationResponse | null> {
  try {
    return await filmLinkApi.fetchMyExpertApplication();
  } catch (err) {
    if (normalizeProblemDetail(err).status === 404) {
      return null;
    }
    throw err;
  }
}

export function useExpertApplicationQueries({
  onSubmitSuccess,
  onSubmitError,
}: {
  readonly onSubmitSuccess: (created: ExpertApplicationResponse) => void;
  readonly onSubmitError: (classified: ExpertApplicationErrorClassification) => void;
}) {
  const queryClient = useQueryClient();

  const applicationQuery = useQuery({
    queryKey: filmLinkQueryKeys.expert.myApplication(),
    queryFn: fetchMyExpertApplicationOrNull,
  });

  const application = applicationQuery.data ?? null;

  const accountQuery = useQuery({
    queryKey: filmLinkQueryKeys.accounts.me(),
    queryFn: () => filmLinkApi.getMyAccount(),
    enabled: application?.status === 'APPROVED',
  });

  const submitMutation = useMutation({
    mutationFn: (payload: SubmitExpertApplicationRequest) =>
      filmLinkApi.submitExpertApplication(payload),
    onSuccess: (created) => {
      queryClient.setQueryData(filmLinkQueryKeys.expert.myApplication(), created);
      void queryClient.invalidateQueries({ queryKey: filmLinkQueryKeys.expert.myApplication() });
      onSubmitSuccess(created);
    },
    onError: (err) => {
      const classified = classifyExpertApplicationError(err);
      onSubmitError(classified);
      if (classified.refreshApplication) {
        void applicationQuery.refetch();
      }
      if (classified.refreshAccount) {
        void accountQuery.refetch();
      }
    },
  });

  const syncAccountToStore = async () => {
    try {
      const account = await filmLinkApi.getMyAccount();
      queryClient.setQueryData(filmLinkQueryKeys.accounts.me(), account);
      setAuthUser(accountResponseToUser(account));
    } catch {
      if (accountQuery.data) {
        setAuthUser(accountResponseToUser(accountQuery.data));
      }
    }
  };

  const refreshRoleAndAccount = async () => {
    await sessionManager.refreshAccessToken();
    await syncAccountToStore();
  };

  return {
    applicationQuery,
    application,
    accountQuery,
    submitMutation,
    syncAccountToStore,
    refreshRoleAndAccount,
  };
}
