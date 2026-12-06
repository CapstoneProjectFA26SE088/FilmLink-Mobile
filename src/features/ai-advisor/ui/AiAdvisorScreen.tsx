import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { router } from 'expo-router';
import { type ComponentRef, type ReactNode, useRef, useState } from 'react';
import { ScrollView, View } from 'react-native';
import {
  type AskChatbotQuestionRequest,
  filmLinkApi,
  filmLinkQueryKeys,
  ORDER_STALE_TIME_MS,
} from '@/shared/api';
import {
  type AiAdvisorDraft,
  AiAdvisorDraftSchema,
  authStore,
  ErrorCode,
  SUGGESTED_PROMPTS,
} from '@/shared/domain';
import { useChatSessionHistory, useDraftPersistence } from '@/shared/hooks';
import {
  type ChatSessionHistoryItem,
  formatDateTimeVn,
  hasErrorCode,
  useStore,
} from '@/shared/lib';
import { useTheme } from '@/shared/theme';
import {
  Alert,
  Badge,
  Button,
  Card,
  DraftRecoveryBanner,
  HStack,
  Icon,
  IconButton,
  Input,
  Screen,
  SegmentedControl,
  type SegmentedOption,
  Text,
  VStack,
} from '@/shared/ui';
import {
  buildDisplayMessages,
  buildLiveChatbotTurn,
  type ChatbotDisplayMessage,
  type LiveChatbotTurn,
  mapChatbotApiError,
  validateChatbotQuestion,
} from '../model/ai-advisor';
import { FilmSimulationSection } from './FilmSimulationSection';

const INITIAL_AI_ADVISOR_DRAFT: AiAdvisorDraft = {
  sessionId: null,
  prompt: '',
};

function isAiAdvisorDraftEmpty(draft: AiAdvisorDraft): boolean {
  return draft.sessionId === null && draft.prompt.trim().length === 0;
}

function MessageBubbleCard({ message }: { readonly message: ChatbotDisplayMessage }) {
  const isAssistant = message.sender === 'ASSISTANT';
  return (
    <Card tone={isAssistant ? 'brand' : 'default'}>
      <VStack gap="xs">
        <HStack justify="between" align="center" gap="xs" className="flex-wrap">
          <Badge
            label={isAssistant ? 'FilmLink AI' : 'Bạn'}
            tone={isAssistant ? 'brand' : 'neutral'}
          />
          {message.fallback ? <Badge label="Ngoài Cẩm nang" tone="warning" /> : null}
        </HStack>
        <Text variant="secondary">{message.content}</Text>
        {message.citations.length > 0 ? (
          <HStack gap="xs" className="flex-wrap">
            {message.citations.map((citation) => (
              <Badge
                key={citation.articleId}
                label={`Cẩm nang #${citation.articleId}: ${citation.title}`}
                tone="info"
              />
            ))}
          </HStack>
        ) : null}
      </VStack>
    </Card>
  );
}

export type AiAdvisorMode = 'tab' | 'modal';
export type AiAdvisorStudioMode = 'chat' | 'simulation';

const AI_STUDIO_MODE_OPTIONS: readonly SegmentedOption<AiAdvisorStudioMode>[] = [
  { value: 'chat', label: 'Hỏi đáp AI' },
  { value: 'simulation', label: 'Giả lập Film' },
];

export type AiAdvisorScreenProps = {
  readonly mode?: AiAdvisorMode;
  readonly tabSwitcher?: ReactNode;
};

function AiAdvisorHeader({
  mode,
  isChatMode,
  historyCount,
  historyOpen,
  canStartNew,
  onToggleHistory,
  onNewSession,
}: {
  readonly mode: AiAdvisorMode;
  readonly isChatMode: boolean;
  readonly historyCount: number;
  readonly historyOpen: boolean;
  readonly canStartNew: boolean;
  readonly onToggleHistory: () => void;
  readonly onNewSession: () => void;
}) {
  return (
    <HStack justify="between" align="center" gap="xs">
      <VStack gap="none" className="flex-1 min-w-0">
        <Text variant="title">Trợ lý AI FilmLink</Text>
        <Text variant="caption" tone="muted">
          {isChatMode
            ? 'Hỏi đáp Cẩm nang Chuyên gia theo phiên'
            : 'Giả lập màu film tất định trước khi chụp'}
        </Text>
      </VStack>
      <HStack gap="xs" align="center">
        {isChatMode ? (
          <Button
            testID="ai.chat.history-toggle"
            label={historyCount > 0 ? `Lịch sử (${historyCount})` : 'Lịch sử'}
            icon={
              <Icon
                name={historyOpen ? 'chevron-up-outline' : 'time-outline'}
                size="sm"
                tone={historyOpen ? 'inverse' : 'default'}
              />
            }
            variant={historyOpen ? 'primary' : 'outline'}
            size="sm"
            onPress={onToggleHistory}
          />
        ) : null}
        {isChatMode && canStartNew ? (
          <Button
            testID="ai.chat.new-session"
            label="+ Mới"
            variant="ghost"
            size="sm"
            onPress={onNewSession}
          />
        ) : null}
        {mode === 'modal' ? (
          <Button
            testID="ai.back"
            label="Đóng"
            variant="ghost"
            size="sm"
            onPress={() => router.back()}
          />
        ) : null}
      </HStack>
    </HStack>
  );
}

function ChatHistoryPanel({
  sessions,
  activeSessionId,
  onSelectSession,
  onDeleteSession,
}: {
  readonly sessions: readonly ChatSessionHistoryItem[];
  readonly activeSessionId: number | null;
  readonly onSelectSession: (sessionId: number) => void;
  readonly onDeleteSession: (sessionId: number) => void;
}) {
  return (
    <Card testID="ai.chat.history-panel" tone="muted">
      <VStack gap="xs">
        <Text variant="caption" tone="secondary">
          Phiên trò chuyện đã lưu của bạn
        </Text>
        {sessions.length === 0 ? (
          <Text testID="ai.chat.history-empty" variant="caption" tone="muted">
            Chưa có phiên trò chuyện nào được lưu. Đặt câu hỏi để mở phiên đầu tiên.
          </Text>
        ) : (
          <ScrollView className="max-h-56" nestedScrollEnabled keyboardShouldPersistTaps="handled">
            <VStack gap="xs">
              {sessions.map((item) => {
                const isActive = item.sessionId === activeSessionId;
                return (
                  <Card
                    key={item.sessionId}
                    tone={isActive ? 'brand' : 'default'}
                    className="p-3"
                    onPress={() => onSelectSession(item.sessionId)}
                  >
                    <HStack justify="between" align="center" gap="xs">
                      <VStack gap="none" className="flex-1 min-w-0">
                        <HStack gap="xs" align="center">
                          <Text
                            testID={`ai.chat.session.${item.sessionId}`}
                            variant="secondary"
                            className="flex-1 min-w-0"
                          >
                            {item.title}
                          </Text>
                          {isActive ? <Badge label="Đang mở" tone="brand" /> : null}
                        </HStack>
                        <Text variant="caption" tone="muted">
                          #{item.sessionId} · {formatDateTimeVn(item.updatedAt)}
                        </Text>
                      </VStack>
                      <IconButton
                        testID={`ai.chat.session-delete.${item.sessionId}`}
                        icon="trash-outline"
                        accessibilityLabel={`Xóa phiên ${item.sessionId}`}
                        onPress={() => onDeleteSession(item.sessionId)}
                      />
                    </HStack>
                  </Card>
                );
              })}
            </VStack>
          </ScrollView>
        )}
      </VStack>
    </Card>
  );
}

function AiAuthPromptSection() {
  return (
    <VStack gap="sm">
      <Alert
        testID="ai.auth-required"
        tone="info"
        message="Đăng nhập tài khoản FilmLink để gửi câu hỏi và lưu lịch sử phiên với Trợ lý AI."
      />
      <Button
        testID="ai.login"
        label="Đăng nhập để hỏi AI"
        variant="primary"
        onPress={() => router.push('/(auth)/login')}
      />
    </VStack>
  );
}

function ChatSuggestedPromptsSection({
  disabled,
  onSelectPrompt,
  onOpenServices,
}: {
  readonly disabled: boolean;
  readonly onSelectPrompt: (prompt: string) => void;
  readonly onOpenServices: () => void;
}) {
  return (
    <VStack gap="xs">
      <Text variant="caption" tone="muted">
        Gợi ý câu hỏi nhanh
      </Text>
      {SUGGESTED_PROMPTS.map((suggestion, idx) => (
        <Button
          key={suggestion}
          testID={`ai.suggest.${idx}`}
          label={suggestion}
          variant="outline"
          size="sm"
          disabled={disabled}
          onPress={() => onSelectPrompt(suggestion)}
        />
      ))}
      <Button
        testID="ai.chat.open-services"
        label="Mở Danh bạ Phòng Lab"
        variant="secondary"
        size="sm"
        onPress={onOpenServices}
      />
    </VStack>
  );
}

function ChatStickyComposer({
  prompt,
  isPending,
  onChangePrompt,
  onSend,
}: {
  readonly prompt: string;
  readonly isPending: boolean;
  readonly onChangePrompt: (text: string) => void;
  readonly onSend: () => void;
}) {
  const { palette } = useTheme();
  return (
    <View
      testID="ai.chat.composer"
      className="border-t px-4 py-2.5"
      style={{ backgroundColor: palette.surface, borderColor: palette.border }}
    >
      <HStack gap="xs" align="center" className="w-full max-w-lg self-center">
        <Input
          testID="ai.chat.input"
          className="flex-1"
          value={prompt}
          onChangeText={onChangePrompt}
          placeholder="Hỏi về chọn phim, tráng scan, push/pull ISO..."
        />
        <Button
          testID="ai.chat.send"
          label={isPending ? 'Đang gửi...' : 'Gửi'}
          icon={<Icon name="send-outline" size="sm" tone="inverse" />}
          size="md"
          variant="primary"
          loading={isPending}
          onPress={onSend}
        />
      </HStack>
    </View>
  );
}

function AiAdvisorScrollBody({
  scrollRef,
  isAuthenticated,
  activeSessionId,
  isLoadingHistory,
  hasRecoverableDraft,
  pendingRetry,
  lastErrorDetail,
  lastSavedAt,
  displayMessages,
  showEmptySuggestions,
  hasFallbackNotice,
  displayedError,
  isSubmitting,
  onRestoreDraft,
  onResetSession,
  onSelectPrompt,
  onOpenServices,
}: {
  readonly scrollRef: React.RefObject<ComponentRef<typeof ScrollView> | null>;
  readonly isAuthenticated: boolean;
  readonly activeSessionId: number | null;
  readonly isLoadingHistory: boolean;
  readonly hasRecoverableDraft: boolean;
  readonly pendingRetry: boolean;
  readonly lastErrorDetail: string | null;
  readonly lastSavedAt: string | null;
  readonly displayMessages: readonly ChatbotDisplayMessage[];
  readonly showEmptySuggestions: boolean;
  readonly hasFallbackNotice: boolean;
  readonly displayedError: string | null;
  readonly isSubmitting: boolean;
  readonly onRestoreDraft: () => void;
  readonly onResetSession: () => void;
  readonly onSelectPrompt: (prompt: string) => void;
  readonly onOpenServices: () => void;
}) {
  return (
    <ScrollView
      ref={scrollRef}
      className="flex-1"
      contentContainerClassName="px-4 py-3"
      keyboardShouldPersistTaps="handled"
      onContentSizeChange={() => {
        if (displayMessages.length > 1) {
          scrollRef.current?.scrollToEnd({ animated: true });
        }
      }}
    >
      <VStack gap="md" className="w-full max-w-lg self-center">
        {!isAuthenticated ? <AiAuthPromptSection /> : null}

        <DraftRecoveryBanner
          testID="ai.chat.draft-recovery"
          visible={hasRecoverableDraft}
          pendingRetry={pendingRetry}
          lastErrorDetail={lastErrorDetail}
          lastSavedAt={lastSavedAt}
          onRestore={onRestoreDraft}
          onDiscard={onResetSession}
        />

        {isAuthenticated && activeSessionId !== null && isLoadingHistory ? (
          <Card testID="ai.chat.loading" tone="muted">
            <Text variant="secondary" tone="muted">
              Đang tải lịch sử phiên trò chuyện #{activeSessionId}...
            </Text>
          </Card>
        ) : null}

        {displayMessages.map((msg) => (
          <MessageBubbleCard key={msg.id} message={msg} />
        ))}

        {showEmptySuggestions ? (
          <ChatSuggestedPromptsSection
            disabled={isSubmitting}
            onSelectPrompt={onSelectPrompt}
            onOpenServices={onOpenServices}
          />
        ) : null}

        {hasFallbackNotice ? (
          <Alert
            testID="ai.chat.fallback"
            tone="warning"
            message="Câu trả lời gần nhất được tổng hợp ngoài Cẩm nang Chuyên gia do chưa có bài viết khớp hoàn toàn."
          />
        ) : null}

        {displayedError ? (
          <Alert testID="ai.chat.error" tone="danger" message={displayedError} />
        ) : null}
      </VStack>
    </ScrollView>
  );
}

export function AiAdvisorScreen({ mode = 'tab', tabSwitcher }: AiAdvisorScreenProps) {
  const queryClient = useQueryClient();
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

  const [studioMode, setStudioMode] = useState<AiAdvisorStudioMode>('chat');
  const [liveTurns, setLiveTurns] = useState<readonly LiveChatbotTurn[]>([]);
  const [latestFallback, setLatestFallback] = useState(false);
  const [validationError, setValidationError] = useState<string | null>(null);
  const [historyOpen, setHistoryOpen] = useState(false);

  const activeSessionId = draft.sessionId;
  const messagesQuery = useQuery({
    queryKey: filmLinkQueryKeys.chatbot.messages(activeSessionId ?? 0, { size: 100 }),
    queryFn: () => filmLinkApi.fetchChatbotSessionMessages(activeSessionId ?? 0, { size: 100 }),
    enabled: isAuthenticated && activeSessionId !== null,
    staleTime: ORDER_STALE_TIME_MS,
  });

  const askMutation = useMutation({
    mutationFn: (payload: AskChatbotQuestionRequest) => filmLinkApi.askChatbotQuestion(payload),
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
    void queryClient.invalidateQueries({
      queryKey: filmLinkQueryKeys.chatbot.messages(sessionId),
    });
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
      void queryClient.invalidateQueries({
        queryKey: filmLinkQueryKeys.chatbot.messages(response.sessionId),
      });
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
            isChatMode={studioMode === 'chat'}
            historyCount={sessions.length}
            historyOpen={historyOpen}
            canStartNew={activeSessionId !== null || messagesQuery.isError}
            onToggleHistory={() => setHistoryOpen((prev) => !prev)}
            onNewSession={handleResetSession}
          />
          {tabSwitcher}
          <SegmentedControl<AiAdvisorStudioMode>
            testIDPrefix="ai.studio"
            options={AI_STUDIO_MODE_OPTIONS}
            value={studioMode}
            onChange={setStudioMode}
          />
          {studioMode === 'chat' && historyOpen ? (
            <ChatHistoryPanel
              sessions={sessions}
              activeSessionId={activeSessionId}
              onSelectSession={handleSelectSession}
              onDeleteSession={handleDeleteSession}
            />
          ) : null}
        </VStack>
      </View>

      {studioMode === 'simulation' ? (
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
    </Screen>
  );
}
