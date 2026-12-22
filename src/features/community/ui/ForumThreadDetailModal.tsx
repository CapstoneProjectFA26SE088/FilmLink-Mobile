import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { type Href, router } from 'expo-router';
import { useState } from 'react';
import { Modal, ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import {
  type ForumAnswerResponse,
  type ForumThreadResponse,
  filmLinkApi,
  filmLinkQueryKeys,
} from '@/shared/api';
import { authStore, type ReportableContentType } from '@/shared/domain';
import { useStore } from '@/shared/lib';
import { useTheme } from '@/shared/theme';
import { Alert, Card, HStack, IconButton, Text, VStack } from '@/shared/ui';
import { ReportContentModal } from '@/shared/widgets';
import { mapForumApiError, validateForumAnswerInput } from '../model/forum';
import { ForumThreadComposerModal } from './ForumThreadComposerModal';
import {
  ForumAnswerComposerCard,
  ForumAnswersList,
  ForumThreadSummaryCard,
} from './ForumThreadDetailParts';

export type ForumThreadDetailModalProps = {
  readonly visible: boolean;
  readonly threadId: number | null;
  readonly onDeleted?: () => void;
  readonly onClose: () => void;
};

type ReportTarget = {
  readonly targetType: ReportableContentType;
  readonly targetId: number;
  readonly summary: string;
};

function ThreadDetailBody({
  threadId,
  onDeleted,
  onClose,
}: Omit<ForumThreadDetailModalProps, 'visible'>) {
  const { palette } = useTheme();
  const insets = useSafeAreaInsets();
  const queryClient = useQueryClient();
  const isAuthenticated = useStore(authStore, (state) => state.isAuthenticated);
  const currentUserId = useStore(authStore, (state) => state.user?.id ?? null);

  const [page, setPage] = useState(0);
  const [answerText, setAnswerText] = useState('');
  const [editingAnswer, setEditingAnswer] = useState<ForumAnswerResponse | null>(null);
  const [answerError, setAnswerError] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [composerOpen, setComposerOpen] = useState(false);
  const [reportTarget, setReportTarget] = useState<ReportTarget | null>(null);

  const safeThreadId = threadId ?? 0;

  const threadQuery = useQuery({
    queryKey: filmLinkQueryKeys.community.forumThreadDetail(safeThreadId),
    queryFn: () => filmLinkApi.fetchPublicForumThreadDetail(safeThreadId),
    enabled: safeThreadId > 0,
  });

  const answersQuery = useQuery({
    queryKey: filmLinkQueryKeys.community.forumAnswers(safeThreadId, { page, size: 10 }),
    queryFn: () => filmLinkApi.fetchPublicForumAnswers(safeThreadId, { page, size: 10 }),
    enabled: safeThreadId > 0,
  });

  const invalidateForum = async () => {
    await Promise.all([
      queryClient.invalidateQueries({ queryKey: ['community', 'forum'] }),
      queryClient.invalidateQueries({ queryKey: filmLinkQueryKeys.community.myForumThreadsRoot }),
    ]);
  };

  const deleteThreadMutation = useMutation({
    mutationFn: () => filmLinkApi.deleteForumThread(safeThreadId),
    onSuccess: async () => {
      await invalidateForum();
      onDeleted?.();
      onClose();
    },
    onError: (err) => setActionError(mapForumApiError(err)),
  });

  const acceptMutation = useMutation({
    mutationFn: (answerId: number | null) =>
      answerId === null
        ? filmLinkApi.clearAcceptedForumAnswer(safeThreadId)
        : filmLinkApi.acceptForumAnswer(safeThreadId, { answerId }),
    onSuccess: async () => {
      setActionError(null);
      await invalidateForum();
    },
    onError: (err) => setActionError(mapForumApiError(err)),
  });

  const saveAnswerMutation = useMutation({
    mutationFn: () =>
      editingAnswer
        ? filmLinkApi.updateForumAnswer(editingAnswer.id, { content: answerText.trim() })
        : filmLinkApi.createForumAnswer(safeThreadId, { content: answerText.trim() }),
    onSuccess: async () => {
      setAnswerText('');
      setEditingAnswer(null);
      setAnswerError(null);
      setActionError(null);
      await invalidateForum();
    },
    onError: (err) => setAnswerError(mapForumApiError(err)),
  });

  const deleteAnswerMutation = useMutation({
    mutationFn: (answerId: number) => filmLinkApi.deleteForumAnswer(answerId),
    onSuccess: async () => {
      setActionError(null);
      await invalidateForum();
    },
    onError: (err) => setActionError(mapForumApiError(err)),
  });

  const openProfile = (accountId: number) => {
    onClose();
    router.push({
      pathname: '/users/[accountId]' as string,
      params: { accountId: String(accountId) },
    } as Href);
  };

  const handleSubmitAnswer = () => {
    if (!isAuthenticated) {
      setAnswerError('Vui lòng đăng nhập để gửi câu trả lời.');
      return;
    }
    const validation = validateForumAnswerInput(answerText);
    if (validation) {
      setAnswerError(validation);
      return;
    }
    setAnswerError(null);
    saveAnswerMutation.mutate();
  };

  const thread: ForumThreadResponse | undefined = threadQuery.data;
  const isThreadAuthor = Boolean(
    thread && currentUserId !== null && String(thread.author.accountId) === String(currentUserId),
  );
  const answers = answersQuery.data?.content ?? [];
  const totalPages = answersQuery.data?.totalPages ?? 0;

  return (
    <View
      testID="community.forum.detail.container"
      className="flex-1"
      style={{ backgroundColor: palette.background, paddingTop: insets.top }}
    >
      <View
        className="border-b px-4 py-3"
        style={{ borderColor: palette.border, backgroundColor: palette.surface }}
      >
        <HStack justify="between" align="center" gap="sm">
          <Text variant="heading" className="flex-1 min-w-0" numberOfLines={1}>
            Chi tiết câu hỏi
          </Text>
          <IconButton
            testID="community.forum.detail.close"
            icon="close-outline"
            accessibilityLabel="Đóng chi tiết câu hỏi"
            onPress={onClose}
          />
        </HStack>
      </View>

      <ScrollView
        className="flex-1 px-4 py-4"
        contentContainerStyle={{ paddingBottom: insets.bottom + 24 }}
      >
        <VStack gap="md" className="w-full max-w-lg self-center">
          {threadQuery.isLoading ? (
            <Card testID="community.forum.detail.loading" tone="muted">
              <Text variant="secondary" tone="muted">
                Đang tải câu hỏi...
              </Text>
            </Card>
          ) : null}

          {threadQuery.error ? (
            <Alert
              testID="community.forum.detail.error"
              tone="danger"
              message={mapForumApiError(threadQuery.error)}
            />
          ) : null}

          {actionError ? (
            <Alert
              testID="community.forum.detail.action-error"
              tone="danger"
              message={actionError}
            />
          ) : null}

          {thread ? (
            <ForumThreadSummaryCard
              thread={thread}
              deletePending={deleteThreadMutation.isPending}
              onOpenProfile={openProfile}
              onEdit={() => setComposerOpen(true)}
              onDelete={() => deleteThreadMutation.mutate()}
              onReport={() =>
                setReportTarget({
                  targetType: 'FORUM_THREAD',
                  targetId: thread.id,
                  summary: thread.title,
                })
              }
            />
          ) : null}

          <VStack gap="xs">
            <Text variant="heading">{`Câu trả lời (${thread?.answerCount ?? answers.length})`}</Text>
            <ForumAnswersList
              answers={answers}
              isLoading={answersQuery.isLoading}
              isThreadAuthor={isThreadAuthor}
              currentUserId={currentUserId}
              acceptPending={acceptMutation.isPending}
              deletePending={deleteAnswerMutation.isPending}
              page={page}
              totalPages={totalPages}
              hasNext={Boolean(answersQuery.data?.hasNext)}
              onAccept={(answerId) => acceptMutation.mutate(answerId)}
              onClearAccepted={() => acceptMutation.mutate(null)}
              onEdit={(target) => {
                setEditingAnswer(target);
                setAnswerText(target.content);
                setAnswerError(null);
              }}
              onDelete={(answerId) => deleteAnswerMutation.mutate(answerId)}
              onReport={(target) =>
                setReportTarget({
                  targetType: 'FORUM_ANSWER',
                  targetId: target.id,
                  summary: target.content,
                })
              }
              onOpenProfile={openProfile}
              onPrevPage={() => setPage((prev) => Math.max(0, prev - 1))}
              onNextPage={() => setPage((prev) => prev + 1)}
            />
          </VStack>

          {thread?.locked ? (
            <Alert
              testID="community.forum.answers.locked"
              tone="warning"
              message="Chủ đề đã bị khóa nên tạm ngừng nhận câu trả lời mới."
            />
          ) : null}

          <ForumAnswerComposerCard
            isAuthenticated={isAuthenticated}
            answerText={answerText}
            answerError={answerError}
            isEditing={editingAnswer !== null}
            isPending={saveAnswerMutation.isPending}
            isLocked={Boolean(thread?.locked)}
            onChangeText={(next) => {
              setAnswerText(next);
              setAnswerError(null);
            }}
            onSubmit={handleSubmitAnswer}
            onCancelEdit={() => {
              setEditingAnswer(null);
              setAnswerText('');
              setAnswerError(null);
            }}
            onLogin={() => {
              onClose();
              router.push('/(auth)/login');
            }}
          />
        </VStack>
      </ScrollView>

      <ForumThreadComposerModal
        visible={composerOpen}
        editingThread={thread ?? null}
        onSaved={() => {
          setComposerOpen(false);
          void invalidateForum();
        }}
        onClose={() => setComposerOpen(false)}
      />

      <ReportContentModal
        visible={reportTarget !== null}
        targetType={reportTarget?.targetType ?? null}
        targetId={reportTarget?.targetId ?? null}
        targetSummary={reportTarget?.summary ?? null}
        onClose={() => setReportTarget(null)}
      />
    </View>
  );
}

export function ForumThreadDetailModal({
  visible,
  threadId,
  onDeleted,
  onClose,
}: ForumThreadDetailModalProps) {
  return (
    <Modal visible={visible} animationType="slide" onRequestClose={onClose}>
      {visible ? (
        <ThreadDetailBody threadId={threadId} onDeleted={onDeleted} onClose={onClose} />
      ) : null}
    </Modal>
  );
}
