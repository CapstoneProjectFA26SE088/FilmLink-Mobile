import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useCallback } from 'react';
import {
  type ForumAnswerPageResponse,
  type ForumAnswerResponse,
  type ForumThreadResponse,
  filmLinkApi,
  filmLinkQueryKeys,
} from '@/shared/api';
import { authStore } from '@/shared/domain';
import { DEFAULT_TOGGLE_DEBOUNCE_MS, useOptimisticToggleBuffer } from '@/shared/hooks';
import {
  ApiError,
  createNetworkProblem,
  createOptimisticIdGenerator,
  isNetworkOnline,
} from '@/shared/lib';
import { mapForumApiError } from '../model/forum';
import {
  appendForumAnswerToPage,
  buildOptimisticForumAnswer,
  patchForumAcceptAcrossQueryClient,
  patchForumAnswerCountAcrossQueryClient,
  removeForumAnswerFromPage,
  replaceForumAnswerInPage,
  updateForumAnswerInPage,
} from '../model/forum-cache';

export const FORUM_ANSWERS_PAGE_SIZE = 10;

const nextOptimisticAnswerId = createOptimisticIdGenerator();

export type SaveForumAnswerVariables = {
  readonly editingAnswer: ForumAnswerResponse | null;
  readonly content: string;
};

export function useForumThreadDetailQueries({
  threadId,
  page,
  onDeleted,
  onClose,
  onAnswerStarted,
  onAnswerRestore,
  onAnswerError,
  onActionError,
}: {
  readonly threadId: number;
  readonly page: number;
  readonly onDeleted?: () => void;
  readonly onClose: () => void;
  readonly onAnswerStarted: () => void;
  readonly onAnswerRestore: (content: string, editingAnswer: ForumAnswerResponse | null) => void;
  readonly onAnswerError: (message: string | null) => void;
  readonly onActionError: (message: string | null) => void;
}) {
  const queryClient = useQueryClient();
  const acceptBuffer = useOptimisticToggleBuffer('forum-accept');
  const answersKey = filmLinkQueryKeys.community.forumAnswers(threadId, {
    page,
    size: FORUM_ANSWERS_PAGE_SIZE,
  });

  const threadQuery = useQuery({
    queryKey: filmLinkQueryKeys.community.forumThreadDetail(threadId),
    queryFn: () => filmLinkApi.fetchPublicForumThreadDetail(threadId),
    enabled: threadId > 0,
  });

  const answersQuery = useQuery({
    queryKey: answersKey,
    queryFn: () =>
      filmLinkApi.fetchPublicForumAnswers(threadId, { page, size: FORUM_ANSWERS_PAGE_SIZE }),
    enabled: threadId > 0,
  });

  const invalidateForum = useCallback(async () => {
    await Promise.all([
      queryClient.invalidateQueries({ queryKey: ['community', 'forum'] }),
      queryClient.invalidateQueries({ queryKey: filmLinkQueryKeys.community.myForumThreadsRoot }),
    ]);
  }, [queryClient]);

  const deleteThreadMutation = useMutation({
    mutationFn: () => filmLinkApi.deleteForumThread(threadId),
    onSuccess: async () => {
      await invalidateForum();
      onDeleted?.();
      onClose();
    },
    onError: (err) => onActionError(mapForumApiError(err)),
  });

  const toggleAcceptedAnswer = useCallback(
    (thread: ForumThreadResponse, targetAnswerId: number | null) => {
      onActionError(null);
      acceptBuffer.trigger<number | null, ForumThreadResponse>({
        entityKey: String(thread.id),
        baseline: thread.acceptedAnswerId,
        desired: targetAnswerId,
        debounceMs: DEFAULT_TOGGLE_DEBOUNCE_MS,
        applyOptimistic: (nextId) => {
          patchForumAcceptAcrossQueryClient(queryClient, thread.id, nextId);
        },
        commit: (nextId) =>
          nextId === null
            ? filmLinkApi.clearAcceptedForumAnswer(thread.id)
            : filmLinkApi.acceptForumAnswer(thread.id, { answerId: nextId }),
        onCommitted: (serverThread) => {
          queryClient.setQueryData(
            filmLinkQueryKeys.community.forumThreadDetail(thread.id),
            serverThread,
          );
          patchForumAcceptAcrossQueryClient(queryClient, thread.id, serverThread.acceptedAnswerId);
        },
        onRollback: (baseId, err) => {
          patchForumAcceptAcrossQueryClient(queryClient, thread.id, baseId);
          onActionError(mapForumApiError(err));
        },
      });
    },
    [acceptBuffer, onActionError, queryClient],
  );

  const saveAnswerMutation = useMutation({
    mutationFn: ({ editingAnswer, content }: SaveForumAnswerVariables) => {
      if (!isNetworkOnline()) {
        throw new ApiError(
          createNetworkProblem('Không có kết nối mạng. Không thể gửi câu trả lời lúc này.'),
          'offline',
        );
      }
      return editingAnswer
        ? filmLinkApi.updateForumAnswer(editingAnswer.id, { content })
        : filmLinkApi.createForumAnswer(threadId, { content });
    },
    onMutate: async ({ editingAnswer, content }) => {
      onAnswerError(null);
      onActionError(null);
      await queryClient.cancelQueries({ queryKey: answersKey });
      const previousAnswers = queryClient.getQueryData<ForumAnswerPageResponse>(answersKey);

      if (editingAnswer) {
        queryClient.setQueryData<ForumAnswerPageResponse>(answersKey, (prev) =>
          updateForumAnswerInPage(prev, editingAnswer.id, content),
        );
        onAnswerStarted();
        return { mode: 'edit' as const, targetId: editingAnswer.id, previousAnswers };
      }

      const tempId = nextOptimisticAnswerId();
      const user = authStore.getState().user;
      const insertedOnCurrentPage = !previousAnswers?.hasNext;
      if (user && insertedOnCurrentPage) {
        const optimisticAnswer = buildOptimisticForumAnswer(tempId, content, user);
        queryClient.setQueryData<ForumAnswerPageResponse>(answersKey, (prev) =>
          appendForumAnswerToPage(prev, optimisticAnswer),
        );
      }
      patchForumAnswerCountAcrossQueryClient(queryClient, threadId, 1);
      onAnswerStarted();
      return { mode: 'create' as const, targetId: tempId, previousAnswers, insertedOnCurrentPage };
    },
    onSuccess: (serverAnswer, _variables, context) => {
      if (context?.mode === 'edit') {
        queryClient.setQueryData<ForumAnswerPageResponse>(answersKey, (prev) =>
          replaceForumAnswerInPage(prev, context.targetId, serverAnswer),
        );
        return;
      }
      if (context?.insertedOnCurrentPage) {
        queryClient.setQueryData<ForumAnswerPageResponse>(answersKey, (prev) =>
          replaceForumAnswerInPage(prev, context.targetId, serverAnswer),
        );
      } else {
        void queryClient.invalidateQueries({
          queryKey: ['community', 'forum', 'answers', threadId],
        });
      }
    },
    onError: (err, variables, context) => {
      if (context?.previousAnswers !== undefined) {
        queryClient.setQueryData(answersKey, context.previousAnswers);
      }
      if (context?.mode === 'create') {
        patchForumAnswerCountAcrossQueryClient(queryClient, threadId, -1);
      }
      onAnswerRestore(variables.content, variables.editingAnswer);
      onAnswerError(mapForumApiError(err));
    },
  });

  const deleteAnswerMutation = useMutation({
    mutationFn: (answerId: number) => {
      if (!isNetworkOnline()) {
        throw new ApiError(
          createNetworkProblem('Không có kết nối mạng. Không thể xóa câu trả lời lúc này.'),
          'offline',
        );
      }
      return filmLinkApi.deleteForumAnswer(answerId);
    },
    onMutate: async (answerId) => {
      onActionError(null);
      await queryClient.cancelQueries({ queryKey: answersKey });
      const previousAnswers = queryClient.getQueryData<ForumAnswerPageResponse>(answersKey);
      const thread = queryClient.getQueryData<ForumThreadResponse>(
        filmLinkQueryKeys.community.forumThreadDetail(threadId),
      );
      const previousAcceptedId = thread?.acceptedAnswerId ?? null;
      const clearedAccepted = previousAcceptedId === answerId;

      queryClient.setQueryData<ForumAnswerPageResponse>(answersKey, (prev) =>
        removeForumAnswerFromPage(prev, answerId),
      );
      patchForumAnswerCountAcrossQueryClient(queryClient, threadId, -1);
      if (clearedAccepted) {
        patchForumAcceptAcrossQueryClient(queryClient, threadId, null);
      }
      return { previousAnswers, previousAcceptedId, clearedAccepted };
    },
    onSuccess: () => {
      const updated = queryClient.getQueryData<ForumAnswerPageResponse>(answersKey);
      if (updated && updated.content.length === 0 && page > 0) {
        void queryClient.invalidateQueries({ queryKey: answersKey });
      }
    },
    onError: (err, _answerId, context) => {
      if (context?.previousAnswers !== undefined) {
        queryClient.setQueryData(answersKey, context.previousAnswers);
      }
      patchForumAnswerCountAcrossQueryClient(queryClient, threadId, 1);
      if (context?.clearedAccepted) {
        patchForumAcceptAcrossQueryClient(queryClient, threadId, context.previousAcceptedId);
      }
      onActionError(mapForumApiError(err));
    },
  });

  return {
    threadQuery,
    answersQuery,
    invalidateForum,
    deleteThreadMutation,
    toggleAcceptedAnswer,
    saveAnswerMutation,
    deleteAnswerMutation,
  };
}
