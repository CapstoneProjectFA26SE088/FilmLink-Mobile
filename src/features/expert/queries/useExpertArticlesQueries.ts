import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { filmLinkApi, filmLinkQueryKeys, type SaveExpertArticleRequest } from '@/shared/api';
import { mapExpertArticleErrorMessage } from '../model/expert';

export const EXPERT_ARTICLES_PAGE_SIZE = 20;

export function buildExpertArticleInvalidationKeys() {
  return [filmLinkQueryKeys.expert.all, filmLinkQueryKeys.community.articles()] as const;
}

export function useExpertArticlesQueries({
  page,
  onCreated,
  onUpdated,
  onKbMutate,
  onKbSettled,
  onKbSubmitted,
  onDeleted,
  onFormError,
  onErrorFeedback,
  onDeleteError,
}: {
  readonly page: number;
  readonly onCreated: () => void;
  readonly onUpdated: () => void;
  readonly onKbMutate: (articleId: number) => void;
  readonly onKbSettled: () => void;
  readonly onKbSubmitted: () => void;
  readonly onDeleted: () => void;
  readonly onFormError: (message: string) => void;
  readonly onErrorFeedback: (message: string) => void;
  readonly onDeleteError: (message: string) => void;
}) {
  const queryClient = useQueryClient();

  const articlesQuery = useQuery({
    queryKey: filmLinkQueryKeys.expert.myArticles({ page, size: EXPERT_ARTICLES_PAGE_SIZE }),
    queryFn: () => filmLinkApi.fetchMyExpertArticles({ page, size: EXPERT_ARTICLES_PAGE_SIZE }),
  });

  const invalidateArticleCaches = () => {
    for (const queryKey of buildExpertArticleInvalidationKeys()) {
      void queryClient.invalidateQueries({ queryKey });
    }
  };

  const createMutation = useMutation({
    mutationFn: (payload: SaveExpertArticleRequest) => filmLinkApi.createExpertArticle(payload),
    onSuccess: () => {
      onCreated();
      invalidateArticleCaches();
    },
    onError: (err) => onFormError(mapExpertArticleErrorMessage(err)),
  });

  const updateMutation = useMutation({
    mutationFn: ({
      id,
      payload,
    }: {
      readonly id: number;
      readonly payload: SaveExpertArticleRequest;
    }) => filmLinkApi.updateExpertArticle(id, payload),
    onSuccess: () => {
      onUpdated();
      invalidateArticleCaches();
    },
    onError: (err) => onFormError(mapExpertArticleErrorMessage(err)),
  });

  const kbMutation = useMutation({
    mutationFn: (articleId: number) => filmLinkApi.submitExpertArticleToKb(articleId),
    onMutate: onKbMutate,
    onSuccess: () => {
      onKbSubmitted();
      invalidateArticleCaches();
    },
    onError: (err) => onErrorFeedback(mapExpertArticleErrorMessage(err)),
    onSettled: onKbSettled,
  });

  const deleteMutation = useMutation({
    mutationFn: (articleId: number) => filmLinkApi.deleteExpertArticle(articleId),
    onSuccess: () => {
      onDeleted();
      invalidateArticleCaches();
    },
    onError: (err) => onDeleteError(mapExpertArticleErrorMessage(err)),
  });

  return {
    articlesQuery,
    createMutation,
    updateMutation,
    kbMutation,
    deleteMutation,
  };
}
