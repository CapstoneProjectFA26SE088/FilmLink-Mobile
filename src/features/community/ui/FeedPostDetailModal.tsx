import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { router } from 'expo-router';
import { useState } from 'react';
import { Modal, ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import {
  type FeedCommentResponse,
  type FeedPostResponse,
  filmLinkApi,
  filmLinkQueryKeys,
} from '@/shared/api';
import { authStore, type ReportableContentType } from '@/shared/domain';
import { formatDateTimeVn, useStore } from '@/shared/lib';
import { useTheme } from '@/shared/theme';
import {
  Alert,
  Badge,
  Button,
  Card,
  EmptyState,
  HStack,
  Icon,
  IconButton,
  Input,
  MediaImage,
  PhotoGallery,
  Text,
  VStack,
} from '@/shared/ui';
import { ReportContentModal } from '@/shared/widgets';
import {
  getRoleBadgeMeta,
  MAX_FEED_COMMENT_CHARS,
  mapCommunityApiError,
  resolveAuthorInitials,
  validateFeedCommentDraft,
} from '../model/community';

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

function CommentRow({
  comment,
  isDeleting,
  onDelete,
  onReport,
}: {
  readonly comment: FeedCommentResponse;
  readonly isDeleting: boolean;
  readonly onDelete: (commentId: number) => void;
  readonly onReport: (comment: FeedCommentResponse) => void;
}) {
  const { palette } = useTheme();
  const roleBadge = getRoleBadgeMeta(comment.author.role);

  return (
    <Card testID={`community.comment.card.${comment.id}`} tone="muted" className="p-3">
      <VStack gap="xs">
        <HStack justify="between" align="center" gap="sm">
          <HStack align="center" gap="xs" className="min-w-0 flex-1">
            {comment.author.avatarUrl ? (
              <MediaImage
                uri={comment.author.avatarUrl}
                accessibilityLabel={comment.author.displayName}
                className="h-7 w-7 rounded-full"
              />
            ) : (
              <View
                className="h-7 w-7 items-center justify-center rounded-full border"
                style={{ backgroundColor: palette.brandSoft, borderColor: palette.brand }}
              >
                <Text variant="caption" tone="brand" className="font-semibold">
                  {resolveAuthorInitials(comment.author.displayName)}
                </Text>
              </View>
            )}
            <VStack gap="none" className="min-w-0 flex-1">
              <HStack align="center" gap="xs" className="flex-wrap">
                <Text variant="caption" className="font-semibold">
                  {comment.author.displayName}
                </Text>
                {roleBadge ? <Badge label={roleBadge.label} tone={roleBadge.tone} /> : null}
              </HStack>
              <Text variant="caption" tone="muted">
                {formatDateTimeVn(comment.createdAt)}
              </Text>
            </VStack>
          </HStack>

          {comment.deletable ? (
            <Button
              testID={`community.comment.delete.${comment.id}`}
              label="Xóa"
              size="sm"
              variant="ghost"
              disabled={isDeleting}
              onPress={() => onDelete(comment.id)}
            />
          ) : (
            <Button
              testID={`community.comment.report.${comment.id}`}
              label="Báo cáo"
              size="sm"
              variant="ghost"
              onPress={() => onReport(comment)}
            />
          )}
        </HStack>
        <Text variant="body">{comment.content}</Text>
      </VStack>
    </Card>
  );
}

function PostSummarySection({
  post,
  isLikePending,
  onToggleLike,
  onReportPost,
}: {
  readonly post: FeedPostResponse;
  readonly isLikePending: boolean;
  readonly onToggleLike: () => void;
  readonly onReportPost: () => void;
}) {
  const sortedPhotos = [...post.images].sort((a, b) => a.displayOrder - b.displayOrder);
  return (
    <Card tone="default">
      <VStack gap="sm">
        {sortedPhotos.length > 0 ? (
          <PhotoGallery
            items={sortedPhotos.map((photo, index) => ({
              id: photo.id,
              uri: photo.url,
              accessibilityLabel: `Ảnh bài đăng #${index + 1}`,
            }))}
            testIDPrefix="community.post-detail.gallery"
            lightboxTitle={`Ảnh của ${post.author.displayName}`}
          />
        ) : null}
        {post.caption ? <Text variant="body">{post.caption}</Text> : null}
        <HStack justify="between" align="center" gap="sm">
          <Button
            testID="community.post-detail.like"
            label={`${post.likedByMe ? 'Đã thích' : 'Thích'} (${post.likeCount})`}
            size="sm"
            variant={post.likedByMe ? 'primary' : 'outline'}
            disabled={isLikePending}
            icon={
              <Icon
                name={post.likedByMe ? 'heart' : 'heart-outline'}
                size="xs"
                tone={post.likedByMe ? 'inverse' : 'brand'}
              />
            }
            onPress={onToggleLike}
          />
          {!post.editable ? (
            <Button
              testID="community.post-detail.report"
              label="Báo cáo bài"
              size="sm"
              variant="ghost"
              icon={<Icon name="flag-outline" size="xs" tone="muted" />}
              onPress={onReportPost}
            />
          ) : null}
        </HStack>
      </VStack>
    </Card>
  );
}

function CommentsListSection({
  comments,
  isLoading,
  error,
  page,
  totalPages,
  hasNext,
  isDeleting,
  onDelete,
  onReport,
  onPrevPage,
  onNextPage,
}: {
  readonly comments: readonly FeedCommentResponse[];
  readonly isLoading: boolean;
  readonly error: unknown;
  readonly page: number;
  readonly totalPages: number;
  readonly hasNext: boolean;
  readonly isDeleting: boolean;
  readonly onDelete: (commentId: number) => void;
  readonly onReport: (comment: FeedCommentResponse) => void;
  readonly onPrevPage: () => void;
  readonly onNextPage: () => void;
}) {
  if (isLoading) {
    return (
      <Card tone="muted" className="p-3">
        <Text variant="caption" tone="muted">
          Đang tải bình luận...
        </Text>
      </Card>
    );
  }
  if (error) {
    return (
      <Alert
        testID="community.comments.list-error"
        tone="danger"
        message={mapCommunityApiError(error)}
      />
    );
  }
  if (comments.length === 0) {
    return (
      <EmptyState
        testID="community.comments.empty"
        title="Chưa có bình luận nào"
        description="Hãy trở thành người đầu tiên để lại nhận xét cho bức ảnh này."
      />
    );
  }
  return (
    <>
      {comments.map((comment) => (
        <CommentRow
          key={comment.id}
          comment={comment}
          isDeleting={isDeleting}
          onDelete={onDelete}
          onReport={onReport}
        />
      ))}
      {totalPages > 1 ? (
        <HStack justify="between" align="center" gap="sm">
          <Button
            testID="community.comments.prev"
            label="Trước"
            size="sm"
            variant="outline"
            disabled={page === 0}
            onPress={onPrevPage}
          />
          <Text variant="caption" tone="muted">
            Trang {page + 1}/{totalPages}
          </Text>
          <Button
            testID="community.comments.next"
            label="Sau"
            size="sm"
            variant="outline"
            disabled={!hasNext}
            onPress={onNextPage}
          />
        </HStack>
      ) : null}
    </>
  );
}

function CommentComposerCard({
  isAuthenticated,
  commentText,
  commentError,
  isPending,
  onChangeText,
  onSubmit,
  onLoginPress,
}: {
  readonly isAuthenticated: boolean;
  readonly commentText: string;
  readonly commentError: string | null;
  readonly isPending: boolean;
  readonly onChangeText: (text: string) => void;
  readonly onSubmit: () => void;
  readonly onLoginPress: () => void;
}) {
  if (!isAuthenticated) {
    return (
      <Card tone="muted" className="p-3">
        <VStack gap="xs">
          <Text variant="caption" tone="secondary">
            Đăng nhập tài khoản FilmLink để gửi bình luận.
          </Text>
          <Button
            testID="community.comments.login"
            label="Đăng nhập ngay"
            size="sm"
            variant="primary"
            onPress={onLoginPress}
          />
        </VStack>
      </Card>
    );
  }

  return (
    <Card tone="muted" className="p-3">
      <VStack gap="xs">
        <Input
          testID="community.comments.input"
          label="Viết bình luận"
          placeholder="Chia sẻ nhận xét về bố cục, màu sắc hoặc cuộn film..."
          value={commentText}
          onChangeText={onChangeText}
          multiline
          helperText={`${commentText.trim().length}/${MAX_FEED_COMMENT_CHARS} ký tự`}
        />
        {commentError ? (
          <Alert testID="community.comments.error" tone="danger" message={commentError} />
        ) : null}
        <Button
          testID="community.comments.submit"
          label={isPending ? 'Đang gửi...' : 'Gửi bình luận'}
          variant="primary"
          loading={isPending}
          disabled={isPending}
          onPress={onSubmit}
        />
      </VStack>
    </Card>
  );
}

function DetailModalHeader({
  post,
  onClose,
}: {
  readonly post: FeedPostResponse | null;
  readonly onClose: () => void;
}) {
  const { palette } = useTheme();
  return (
    <View
      className="border-b px-4 py-3"
      style={{ borderColor: palette.border, backgroundColor: palette.surface }}
    >
      <HStack justify="between" align="center" gap="sm">
        <VStack gap="none" className="min-w-0 flex-1">
          <Text variant="heading">Chi tiết bài đăng</Text>
          {post ? (
            <Text variant="caption" tone="muted" numberOfLines={1}>
              {post.author.displayName} · {post.commentCount} bình luận
            </Text>
          ) : null}
        </VStack>
        <IconButton
          testID="community.post-detail.close"
          icon="close-outline"
          accessibilityLabel="Đóng chi tiết bài đăng"
          onPress={onClose}
        />
      </HStack>
    </View>
  );
}

function FeedPostDetailBody({
  postId,
  initialPost,
  onClose,
}: Omit<FeedPostDetailModalProps, 'visible'>) {
  const { palette } = useTheme();
  const insets = useSafeAreaInsets();
  const queryClient = useQueryClient();
  const isAuthenticated = useStore(authStore, (state) => state.isAuthenticated);

  const [commentText, setCommentText] = useState('');
  const [commentError, setCommentError] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [page, setPage] = useState(0);
  const [reportTarget, setReportTarget] = useState<ReportTarget | null>(null);

  const safePostId = postId ?? 0;

  const detailQuery = useQuery({
    queryKey: filmLinkQueryKeys.community.feedDetail(safePostId),
    queryFn: () => filmLinkApi.fetchPublicFeedPostDetail(safePostId),
    enabled: safePostId > 0,
    initialData: initialPost ?? undefined,
  });

  const commentsQuery = useQuery({
    queryKey: filmLinkQueryKeys.community.comments(safePostId, { page, size: 20 }),
    queryFn: () => filmLinkApi.fetchPublicFeedComments(safePostId, { page, size: 20 }),
    enabled: safePostId > 0,
  });

  const invalidatePostAndComments = async () => {
    setActionError(null);
    await Promise.all([
      queryClient.invalidateQueries({
        queryKey: filmLinkQueryKeys.community.comments(safePostId, { page, size: 20 }),
      }),
      queryClient.invalidateQueries({
        queryKey: filmLinkQueryKeys.community.feedDetail(safePostId),
      }),
      queryClient.invalidateQueries({ queryKey: filmLinkQueryKeys.community.all }),
    ]);
  };

  const likeMutation = useMutation({
    mutationFn: (target: FeedPostResponse) =>
      target.likedByMe
        ? filmLinkApi.unlikeFeedPost(target.id)
        : filmLinkApi.likeFeedPost(target.id),
    onSuccess: invalidatePostAndComments,
    onError: (error) => setActionError(mapCommunityApiError(error)),
  });

  const addCommentMutation = useMutation({
    mutationFn: (content: string) => filmLinkApi.createFeedComment(safePostId, { content }),
    onSuccess: async () => {
      setCommentText('');
      setCommentError(null);
      await invalidatePostAndComments();
    },
    onError: (error) => setActionError(mapCommunityApiError(error)),
  });

  const deleteCommentMutation = useMutation({
    mutationFn: (commentId: number) => filmLinkApi.deleteFeedComment(commentId),
    onSuccess: invalidatePostAndComments,
    onError: (error) => setActionError(mapCommunityApiError(error)),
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
    likeMutation.mutate(post);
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
              isLikePending={likeMutation.isPending}
              onToggleLike={handleToggleLike}
              onReportPost={() =>
                setReportTarget({
                  targetType: 'PHOTO_FEED_POST',
                  targetId: post.id,
                  summary: post.caption ?? `Bài đăng của ${post.author.displayName}`,
                })
              }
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
              isDeleting={deleteCommentMutation.isPending}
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
