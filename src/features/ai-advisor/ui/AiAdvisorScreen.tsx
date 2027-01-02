import { router } from 'expo-router';
import { type ComponentRef, type ReactNode, useRef, useState } from 'react';
import { type ScrollView, View } from 'react-native';
import { isFeatureEnabled } from '@/shared/config';
import { type AiAdvisorDraft, AiAdvisorDraftSchema, authStore, ErrorCode } from '@/shared/domain';
import { useChatSessionHistory, useDraftPersistence } from '@/shared/hooks';
import { hasErrorCode, useStore } from '@/shared/lib';
import { useTheme } from '@/shared/theme';
import { Screen, SegmentedControl, type SegmentedOption, VStack } from '@/shared/ui';
import { ArticleReaderModal } from '@/shared/widgets';
import {
  buildDisplayMessages,
  buildLiveChatbotTurn,
  type LiveChatbotTurn,
  mapChatbotApiError,
  validateChatbotQuestion,
} from '../model/ai-advisor';
import { useAiAdvisorQueries } from '../queries/useAiAdvisorQueries';
import {
  AiAdvisorHeader,
  type AiAdvisorMode,
  AiAdvisorScrollBody,
  ChatHistoryPanel,
  ChatStickyComposer,
} from './AiAdvisorSections';
import { FilmSimulationSection } from './FilmSimulationSection';

export type { AiAdvisorMode } from './AiAdvisorSections';
export type AiAdvisorStudioMode = 'chat' | 'simulation';

const INITIAL_AI_ADVISOR_DRAFT: AiAdvisorDraft = {
  sessionId: null,
  prompt: '',
};

function isAiAdvisorDraftEmpty(draft: AiAdvisorDraft): boolean {
  return draft.sessionId === null && draft.prompt.trim().length === 0;
}

const AI_STUDIO_MODE_OPTIONS: readonly SegmentedOption<AiAdvisorStudioMode>[] = [
  { value: 'chat', label: 'Hỏi đáp AI' },
  { value: 'simulation', label: 'Giả lập Film' },
];

export type AiAdvisorScreenProps = {
  readonly mode?: AiAdvisorMode;
  readonly tabSwitcher?: ReactNode;
};

export function AiAdvisorScreen({ mode = 'tab', tabSwitcher }: AiAdvisorScreenProps) {
  const { palette } = useTheme();
  const scrollRef = useRef<ComponentRef<typeof ScrollView>>(null);
  const user = useStore(authStore, (state) => state.user);
  const isAuthenticated = useStore(authStore, (state) => state.isAuthenticated);
  const {
    draft,
    hasRecoverableDraft,
    pendingRetry,
    lastErrorDetail,
    lastSavedAt,
    updateDraft,
    restoreDraft,
    markSubmissionFailed,
    clearDraft,
  } = useDraftPersistence<AiAdvisorDraft>({
    flowKey: 'ai_advisor_draft',
    accountId: user?.id ?? null,
    schema: AiAdvisorDraftSchema,
    initialDraft: INITIAL_AI_ADVISOR_DRAFT,
    isEmpty: isAiAdvisorDraftEmpty,
  });

  const { sessions, recordTurn, removeSession } = useChatSessionHistory({
    accountId: user?.id ?? null,
  });

  const isFilmSimulationEnabled = isFeatureEnabled('filmSimulation');
  const [studioMode, setStudioMode] = useState<AiAdvisorStudioMode>('chat');
  const effectiveStudioMode: AiAdvisorStudioMode = isFilmSimulationEnabled ? studioMode : 'chat';
  const [liveTurns, setLiveTurns] = useState<readonly LiveChatbotTurn[]>([]);
  const [latestFallback, setLatestFallback] = useState(false);
  const [validationError, setValidationError] = useState<string | null>(null);
  const [historyOpen, setHistoryOpen] = useState(false);
  const [selectedCitationArticleId, setSelectedCitationArticleId] = useState<number | null>(null);

  const activeSessionId = draft.sessionId;
  const { messagesQuery, askMutation, invalidateSessionMessages } = useAiAdvisorQueries({
    isAuthenticated,
    activeSessionId,
  });

  const displayMessages = buildDisplayMessages(
    messagesQuery.data?.content,
    liveTurns,
    activeSessionId,
    latestFallback,
  );
  const hasFallbackNotice = latestFallback || displayMessages.some((msg) => msg.fallback);
  const queryError = messagesQuery.isError ? mapChatbotApiError(messagesQuery.error) : null;
  const submitError = askMutation.isError ? mapChatbotApiError(askMutation.error) : null;
  const displayedError = validationError ?? submitError ?? queryError;
  const showEmptySuggestions = activeSessionId === null && liveTurns.length === 0;

  const handleResetSession = () => {
    setLiveTurns([]);
    setLatestFallback(false);
    setValidationError(null);
    setHistoryOpen(false);
    askMutation.reset();
    void clearDraft();
  };

  const handleSelectSession = (sessionId: number) => {
    setLiveTurns([]);
    setLatestFallback(false);
    setValidationError(null);
    setHistoryOpen(false);
    askMutation.reset();
    updateDraft((prev) => ({ ...prev, sessionId }));
    invalidateSessionMessages(sessionId);
  };

  const handleDeleteSession = (sessionId: number) => {
    void removeSession(sessionId);
    if (activeSessionId === sessionId) {
      handleResetSession();
    }
  };

  const handleSend = async (customPrompt?: string) => {
    const question = (customPrompt ?? draft.prompt).trim();
    if (!isAuthenticated) {
      setValidationError('Vui lòng đăng nhập để trò chuyện cùng Trợ lý AI FilmLink.');
      return;
    }
    const validation = validateChatbotQuestion(question);
    if (validation) {
      setValidationError(validation);
      return;
    }
    setValidationError(null);
    try {
      const nowIso = new Date().toISOString();
      const response = await askMutation.mutateAsync({
        question,
        sessionId: activeSessionId,
      });
      setLiveTurns((prev) => [
        ...prev,
        buildLiveChatbotTurn(question, response, nowIso, prev.length + 1),
      ]);
      setLatestFallback(response.fallback);
      updateDraft((prev) => ({
        sessionId: response.sessionId,
        prompt: customPrompt ? prev.prompt : '',
      }));
      void recordTurn({
        sessionId: response.sessionId,
        question,
        answer: response.answer,
        timestamp: nowIso,
      });
      invalidateSessionMessages(response.sessionId);
    } catch (error) {
      await markSubmissionFailed(error);
      if (hasErrorCode(error, ErrorCode.AI_CHAT_SESSION_NOT_FOUND)) {
        if (activeSessionId !== null) {
          void removeSession(activeSessionId);
        }
        updateDraft((prev) => ({ ...prev, sessionId: null }));
      }
    }
  };

  const handleOpenServices = () => {
    if (mode === 'modal') {
      router.back();
    }
    router.push('/(tabs)/services');
  };

  return (
    <Screen
      testID="ai.screen"
      scroll={false}
      edges={mode === 'modal' ? 'all' : 'top'}
      padded={false}
    >
      <View className="border-b px-4 pt-3 pb-2.5" style={{ borderColor: palette.border }}>
        <VStack gap="sm" className="w-full max-w-lg self-center">
          <AiAdvisorHeader
            mode={mode}
            isChatMode={effectiveStudioMode === 'chat'}
            historyCount={sessions.length}
            historyOpen={historyOpen}
            canStartNew={activeSessionId !== null || messagesQuery.isError}
            onToggleHistory={() => setHistoryOpen((prev) => !prev)}
            onNewSession={handleResetSession}
          />
          {tabSwitcher}
          {isFilmSimulationEnabled ? (
            <SegmentedControl<AiAdvisorStudioMode>
              testIDPrefix="ai.studio"
              options={AI_STUDIO_MODE_OPTIONS}
              value={effectiveStudioMode}
              onChange={setStudioMode}
            />
          ) : null}
          {effectiveStudioMode === 'chat' && historyOpen ? (
            <ChatHistoryPanel
              sessions={sessions}
              activeSessionId={activeSessionId}
              onSelectSession={handleSelectSession}
              onDeleteSession={handleDeleteSession}
            />
          ) : null}
        </VStack>
      </View>

      {effectiveStudioMode === 'simulation' ? (
        <FilmSimulationSection
          key={user?.id ?? 'guest'}
          isAuthenticated={isAuthenticated}
          onRequireLogin={() => router.push('/(auth)/login')}
        />
      ) : (
        <>
          <AiAdvisorScrollBody
            scrollRef={scrollRef}
            isAuthenticated={isAuthenticated}
            activeSessionId={activeSessionId}
            isLoadingHistory={messagesQuery.isLoading}
            hasRecoverableDraft={hasRecoverableDraft}
            pendingRetry={pendingRetry}
            lastErrorDetail={lastErrorDetail}
            lastSavedAt={lastSavedAt}
            displayMessages={displayMessages}
            showEmptySuggestions={showEmptySuggestions}
            hasFallbackNotice={hasFallbackNotice}
            displayedError={displayedError}
            isSubmitting={askMutation.isPending}
            onRestoreDraft={() => {
              setValidationError(null);
              void restoreDraft();
            }}
            onResetSession={handleResetSession}
            onSelectPrompt={(suggestion) => void handleSend(suggestion)}
            onSelectCitation={setSelectedCitationArticleId}
            onOpenServices={handleOpenServices}
          />

          <ChatStickyComposer
            prompt={draft.prompt}
            isPending={askMutation.isPending}
            onChangePrompt={(prompt) => {
              setValidationError(null);
              updateDraft((prev) => ({ ...prev, prompt }));
            }}
            onSend={() => void handleSend()}
          />
        </>
      )}
      <ArticleReaderModal
        visible={selectedCitationArticleId !== null}
        articleId={selectedCitationArticleId}
        onClose={() => setSelectedCitationArticleId(null)}
      />
    </Screen>
  );
}
