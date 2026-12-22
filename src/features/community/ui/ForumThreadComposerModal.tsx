import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { Modal, ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { type ForumThreadResponse, filmLinkApi, filmLinkQueryKeys } from '@/shared/api';
import { authStore, type ForumTopic } from '@/shared/domain';
import { useDraftPersistence } from '@/shared/hooks';
import { useStore } from '@/shared/lib';
import { useTheme } from '@/shared/theme';
import {
  Alert,
  Button,
  DraftRecoveryBanner,
  FilterChipGroup,
  HStack,
  IconButton,
  Input,
  Text,
  VStack,
} from '@/shared/ui';
import {
  FORUM_TOPIC_OPTIONS,
  type ForumThreadDraft,
  ForumThreadDraftSchema,
  INITIAL_FORUM_THREAD_DRAFT,
  isForumThreadDraftEmpty,
  MAX_FORUM_CONTENT_CHARS,
  MAX_FORUM_TITLE_CHARS,
  mapForumApiError,
  validateForumThreadInput,
} from '../model/forum';

export type ForumThreadComposerModalProps = {
  readonly visible: boolean;
  readonly editingThread?: ForumThreadResponse | null;
  readonly onSaved: (thread: ForumThreadResponse) => void;
  readonly onClose: () => void;
};

function ComposerBody({
  editingThread,
  onSaved,
  onClose,
}: Omit<ForumThreadComposerModalProps, 'visible'>) {
  const { palette } = useTheme();
  const insets = useSafeAreaInsets();
  const queryClient = useQueryClient();
  const userId = useStore(authStore, (state) => state.user?.id ?? null);
  const isEditing = Boolean(editingThread);

  const draftState = useDraftPersistence<ForumThreadDraft>({
    flowKey: 'forum_draft',
    accountId: userId,
    schema: ForumThreadDraftSchema,
    initialDraft: INITIAL_FORUM_THREAD_DRAFT,
    isEmpty: isForumThreadDraftEmpty,
  });

  const [editTitle, setEditTitle] = useState(editingThread?.title ?? '');
  const [editContent, setEditContent] = useState(editingThread?.content ?? '');
  const [editTopic, setEditTopic] = useState<ForumTopic>(
    editingThread?.topic ?? INITIAL_FORUM_THREAD_DRAFT.topic,
  );
  const [titleError, setTitleError] = useState<string | null>(null);
  const [contentError, setContentError] = useState<string | null>(null);
  const [submitError, setSubmitError] = useState<string | null>(null);

  const title = isEditing ? editTitle : draftState.draft.title;
  const content = isEditing ? editContent : draftState.draft.content;
  const topic = isEditing ? editTopic : draftState.draft.topic;

  const setTitle = (next: string) => {
    setTitleError(null);
    setSubmitError(null);
    if (isEditing) {
      setEditTitle(next);
    } else {
      draftState.updateDraft((prev) => ({ ...prev, title: next }));
    }
  };

  const setContent = (next: string) => {
    setContentError(null);
    setSubmitError(null);
    if (isEditing) {
      setEditContent(next);
    } else {
      draftState.updateDraft((prev) => ({ ...prev, content: next }));
    }
  };

  const setTopic = (next: ForumTopic) => {
    setSubmitError(null);
    if (isEditing) {
      setEditTopic(next);
    } else {
      draftState.updateDraft((prev) => ({ ...prev, topic: next }));
    }
  };

  const saveMutation = useMutation({
    mutationFn: () => {
      const payload = { title: title.trim(), content: content.trim(), topic };
      return editingThread
        ? filmLinkApi.updateForumThread(editingThread.id, payload)
        : filmLinkApi.createForumThread(payload);
    },
    onSuccess: async (saved) => {
      if (!isEditing) {
        await draftState.clearDraft();
      }
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ['community', 'forum'] }),
        queryClient.invalidateQueries({ queryKey: filmLinkQueryKeys.community.myForumThreadsRoot }),
      ]);
      onSaved(saved);
    },
    onError: async (error) => {
      setSubmitError(mapForumApiError(error));
      if (!isEditing) {
        await draftState.markSubmissionFailed(error);
      }
    },
  });

  const handleSubmit = () => {
    const validation = validateForumThreadInput({ title, content });
    setTitleError(validation.titleError);
    setContentError(validation.contentError);
    if (validation.titleError || validation.contentError) {
      return;
    }
    setSubmitError(null);
    saveMutation.mutate();
  };

  return (
    <View
      testID="community.forum.composer.container"
      className="flex-1"
      style={{ backgroundColor: palette.background, paddingTop: insets.top }}
    >
      <View
        className="border-b px-4 py-3"
        style={{ borderColor: palette.border, backgroundColor: palette.surface }}
      >
        <HStack justify="between" align="center" gap="sm">
          <Text variant="heading" className="flex-1 min-w-0">
            {isEditing ? 'Chỉnh sửa chủ đề' : 'Đặt câu hỏi mới'}
          </Text>
          <IconButton
            testID="community.forum.composer.close"
            icon="close-outline"
            accessibilityLabel="Đóng trình soạn câu hỏi"
            onPress={onClose}
          />
        </HStack>
      </View>

      <ScrollView
        className="flex-1 px-4 py-4"
        contentContainerStyle={{ paddingBottom: insets.bottom + 24 }}
      >
        <VStack gap="md" className="w-full max-w-lg self-center">
          {!isEditing ? (
            <DraftRecoveryBanner
              testID="community.forum.composer.draft-recovery"
              visible={draftState.hasRecoverableDraft}
              pendingRetry={draftState.pendingRetry}
              lastErrorDetail={draftState.lastErrorDetail}
              lastSavedAt={draftState.lastSavedAt}
              onRestore={() => {
                setSubmitError(null);
                void draftState.restoreDraft();
              }}
              onDiscard={() => {
                setSubmitError(null);
                void draftState.clearDraft();
              }}
            />
          ) : null}

          <FilterChipGroup
            testIDPrefix="community.forum.composer.topic"
            label="Chủ đề"
            options={FORUM_TOPIC_OPTIONS}
            value={topic}
            onChange={setTopic}
            scrollable
          />

          <Input
            testID="community.forum.composer.title"
            label="Tiêu đề câu hỏi"
            placeholder="Ví dụ: Cách đo sáng cho Kodak Gold 200 khi chụp ngược sáng?"
            value={title}
            onChangeText={setTitle}
            error={titleError ?? undefined}
            helperText={`${title.trim().length}/${MAX_FORUM_TITLE_CHARS} ký tự`}
          />

          <Input
            testID="community.forum.composer.content"
            label="Nội dung chi tiết"
            placeholder="Mô tả máy ảnh, ống kính, loại phim, điều kiện chụp..."
            value={content}
            onChangeText={setContent}
            multiline
            error={contentError ?? undefined}
            helperText={`${content.trim().length}/${MAX_FORUM_CONTENT_CHARS} ký tự`}
          />

          {submitError ? (
            <Alert testID="community.forum.composer.error" tone="danger" message={submitError} />
          ) : null}

          <Button
            testID="community.forum.composer.submit"
            label={isEditing ? 'Lưu thay đổi' : 'Đăng câu hỏi'}
            variant="primary"
            loading={saveMutation.isPending}
            disabled={saveMutation.isPending}
            onPress={handleSubmit}
          />
        </VStack>
      </ScrollView>
    </View>
  );
}

export function ForumThreadComposerModal({
  visible,
  editingThread,
  onSaved,
  onClose,
}: ForumThreadComposerModalProps) {
  return (
    <Modal visible={visible} animationType="slide" onRequestClose={onClose}>
      {visible ? (
        <ComposerBody editingThread={editingThread} onSaved={onSaved} onClose={onClose} />
      ) : null}
    </Modal>
  );
}
