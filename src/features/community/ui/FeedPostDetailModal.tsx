import { type Href, router } from 'expo-router';
import { useState } from 'react';
import { Modal, ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import type { FeedPostResponse } from '@/shared/api';
import { authStore, type ReportableContentType } from '@/shared/domain';
import { useStore } from '@/shared/lib';
import { useTheme } from '@/shared/theme';
import { Alert, Card, Text, VStack } from '@/shared/ui';
import { ReportContentModal } from '@/shared/widgets';
import { mapCommunityApiError, validateFeedCommentDraft } from '../model/community';
import { useFeedPostDetailQueries } from '../queries/useFeedPostDetailQueries';
import {
  CommentComposerCard,
  CommentsListSection,
  DetailModalHeader,
  PostSummarySection,
} from './FeedPostDetailSections';

export type FeedPostDetailModalProps = {
  readonly visible: boolean;
  readonly postId: number | null;
  readonly initialPost?: FeedPostResponse | null;
  readonly onClose: () => void;
};

type ReportTarget = {
  readonly targetType: ReportableContentType;
  readonly targetId: number;
  readonly summary: string;
};

function FeedPostDetailBody({
  postId,
  initialPost,
  onClose,
}: Omit<FeedPostDetailModalProps, 'visible'>) {
  const { palette } = useTheme();
  const insets = useSafeAreaInsets();
  const isAuthenticated = useStore(authStore, (state) => state.isAuthenticated);

  const [commentText, setCommentText] = useState('');
  const [commentError, setCommentError] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [page, setPage] = useState(0);
  const [reportTarget, setReportTarget] = useState<ReportTarget | null>(null);

  const safePostId = postId ?? 0;

  const { detailQuery, commentsQuery, toggleLike, addCommentMutation, deleteCommentMutation } =
    useFeedPostDetailQueries({
      postId: safePostId,
      initialPost,
      page,
      onCommentStarted: () => {
        setCommentText('');
        setCommentError(null);
      },
      onCommentRestore: (content) => {
        setCommentText((prev) => (prev.trim().length === 0 ? content : prev));
      },
      onActionError: setActionError,
    });

  const post = detailQuery.data ?? null;

  const handleToggleLike = () => {
    if (!post) {
      return;
    }
    if (!isAuthenticated) {
      setActionError('Vui lòng đăng nhập để thả tim bài viết.');
      return;
    }
    toggleLike(post);
  };

  const handleSendComment = () => {
    if (!isAuthenticated) {
      setCommentError('Vui lòng đăng nhập để bình luận bài viết.');
      return;
    }
    const validationError = validateFeedCommentDraft(commentText);
    if (validationError) {
      setCommentError(validationError);
      return;
    }
    setCommentError(null);
    addCommentMutation.mutate(commentText.trim());
  };

  return (
    <View
      testID="community.post-detail.container"
      className="flex-1"
      style={{ backgroundColor: palette.background, paddingTop: insets.top }}
    >
      <DetailModalHeader post={post} onClose={onClose} />

      <ScrollView
        className="flex-1 px-4 py-4"
        contentContainerStyle={{ paddingBottom: insets.bottom + 24 }}
      >
        <VStack gap="md" className="w-full max-w-lg self-center">
          {detailQuery.isLoading && !post ? (
            <Card testID="community.post-detail.loading" tone="muted">
              <Text variant="secondary" tone="muted">
                Đang tải bài đăng...
              </Text>
            </Card>
          ) : null}

          {detailQuery.error && !post ? (
            <Alert
              testID="community.post-detail.error"
              tone="danger"
              message={mapCommunityApiError(detailQuery.error)}
            />
          ) : null}

          {actionError ? (
            <Alert
              testID="community.post-detail.action-error"
              tone="danger"
              message={actionError}
            />
          ) : null}

          {post ? (
            <PostSummarySection
              post={post}
              isLikePending={false}
              onToggleLike={handleToggleLike}
              onReportPost={() =>
                setReportTarget({
                  targetType: 'PHOTO_FEED_POST',
                  targetId: post.id,
                  summary: post.caption ?? `Bài đăng của ${post.author.displayName}`,
                })
              }
              onOpenAuthorProfile={(accountId) => {
                if (accountId > 0) {
                  onClose();
                  router.push({
                    pathname: '/users/[accountId]' as string,
                    params: { accountId: String(accountId) },
                  } as Href);
                }
              }}
            />
          ) : null}

          <VStack gap="xs">
            <Text variant="heading">Bình luận</Text>
            <CommentsListSection
              comments={commentsQuery.data?.content ?? []}
              isLoading={commentsQuery.isLoading && !commentsQuery.data}
              error={commentsQuery.error}
              page={page}
              totalPages={commentsQuery.data?.totalPages ?? 0}
              hasNext={Boolean(commentsQuery.data?.hasNext)}
              isDeleting={false}
              onDelete={(commentId) => deleteCommentMutation.mutate(commentId)}
              onReport={(target) =>
                setReportTarget({
                  targetType: 'PHOTO_FEED_COMMENT',
                  targetId: target.id,
                  summary: `${target.author.displayName}: "${target.content}"`,
                })
              }
              onPrevPage={() => setPage((prev) => Math.max(0, prev - 1))}
              onNextPage={() => setPage((prev) => prev + 1)}
            />
          </VStack>

          <CommentComposerCard
            isAuthenticated={isAuthenticated}
            commentText={commentText}
            commentError={commentError}
            isPending={addCommentMutation.isPending}
            onChangeText={(text) => {
              setCommentText(text);
              setCommentError(null);
            }}
            onSubmit={handleSendComment}
            onLoginPress={() => {
              onClose();
              router.push('/(auth)/login');
            }}
          />
        </VStack>
      </ScrollView>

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

export function FeedPostDetailModal({
  visible,
  postId,
  initialPost,
  onClose,
}: FeedPostDetailModalProps) {
  return (
    <Modal visible={visible} animationType="slide" onRequestClose={onClose}>
      {visible ? (
        <FeedPostDetailBody postId={postId} initialPost={initialPost} onClose={onClose} />
      ) : null}
    </Modal>
  );
}
