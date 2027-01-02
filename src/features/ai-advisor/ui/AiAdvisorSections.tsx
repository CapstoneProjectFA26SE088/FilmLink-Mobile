import { router } from 'expo-router';
import type { ComponentRef, RefObject } from 'react';
import { ScrollView, View } from 'react-native';
import { SUGGESTED_PROMPTS } from '@/shared/domain';
import { type ChatSessionHistoryItem, formatDateTimeVn } from '@/shared/lib';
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
  Text,
  VStack,
} from '@/shared/ui';
import type { ChatbotDisplayMessage } from '../model/ai-advisor';

export type AiAdvisorMode = 'tab' | 'modal';

export function MessageBubbleCard({
  message,
  onSelectCitation,
}: {
  readonly message: ChatbotDisplayMessage;
  readonly onSelectCitation: (articleId: number) => void;
}) {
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
              <Button
                key={citation.articleId}
                testID={`ai.chat.citation.${citation.articleId}`}
                label={`Cẩm nang #${citation.articleId}: ${citation.title}`}
                size="sm"
                variant="outline"
                icon={<Icon name="book-outline" size="xs" tone="brand" />}
                onPress={() => onSelectCitation(citation.articleId)}
              />
            ))}
          </HStack>
        ) : null}
      </VStack>
    </Card>
  );
}

export function AiAdvisorHeader({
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

export function ChatHistoryPanel({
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

export function ChatStickyComposer({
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
          placeholder="Hỏi chọn phim, tráng scan, ISO..."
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

export function AiAdvisorScrollBody({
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
  onSelectCitation,
  onOpenServices,
}: {
  readonly scrollRef: RefObject<ComponentRef<typeof ScrollView> | null>;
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
  readonly onSelectCitation: (articleId: number) => void;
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
          <MessageBubbleCard key={msg.id} message={msg} onSelectCitation={onSelectCitation} />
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
