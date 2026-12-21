import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  type AskChatbotQuestionRequest,
  filmLinkApi,
  filmLinkQueryKeys,
  ORDER_STALE_TIME_MS,
} from '@/shared/api';

export const CHATBOT_MESSAGES_LIMIT = 100;

export function useAiAdvisorQueries({
  isAuthenticated,
  activeSessionId,
}: {
  readonly isAuthenticated: boolean;
  readonly activeSessionId: number | null;
}) {
  const queryClient = useQueryClient();

  const messagesQuery = useQuery({
    queryKey: filmLinkQueryKeys.chatbot.messages(activeSessionId ?? 0, {
      size: CHATBOT_MESSAGES_LIMIT,
    }),
    queryFn: () =>
      filmLinkApi.fetchChatbotSessionMessages(activeSessionId ?? 0, {
        size: CHATBOT_MESSAGES_LIMIT,
      }),
    enabled: isAuthenticated && activeSessionId !== null,
    staleTime: ORDER_STALE_TIME_MS,
  });

  const askMutation = useMutation({
    mutationFn: (payload: AskChatbotQuestionRequest) => filmLinkApi.askChatbotQuestion(payload),
  });

  const invalidateSessionMessages = (sessionId: number) => {
    void queryClient.invalidateQueries({
      queryKey: filmLinkQueryKeys.chatbot.messages(sessionId),
    });
  };

  return {
    messagesQuery,
    askMutation,
    invalidateSessionMessages,
  };
}
