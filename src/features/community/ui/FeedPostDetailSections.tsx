import { View } from 'react-native';
import type { FeedCommentResponse, FeedPostResponse } from '@/shared/api';
import { formatDateTimeVn, isOptimisticId } from '@/shared/lib';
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
import {
  getRoleBadgeMeta,
  MAX_FEED_COMMENT_CHARS,
  mapCommunityApiError,
  resolveAuthorInitials,
} from '../model/community';

export function CommentRow({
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
  const isOptimistic = isOptimisticId(comment.id);

  return (
    <Card
      testID={`community.comment.card.${comment.id}`}
      tone="muted"
      className={isOptimistic ? 'p-3 opacity-75' : 'p-3'}
    >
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
                {isOptimistic ? 'Đang gửi...' : formatDateTimeVn(comment.createdAt)}
              </Text>
            </VStack>
          </HStack>

          {!isOptimistic ? (
            comment.deletable ? (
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
            )
          ) : null}
        </HStack>
        <Text variant="body">{comment.content}</Text>
      </VStack>
    </Card>
  );
}

export function PostSummarySection({
  post,
  isLikePending: _isLikePending,
  onToggleLike,
  onReportPost,
  onOpenAuthorProfile,
}: {
  readonly post: FeedPostResponse;
  readonly isLikePending: boolean;
  readonly onToggleLike: () => void;
  readonly onReportPost: () => void;
  readonly onOpenAuthorProfile?: (accountId: number) => void;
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
        <HStack justify="between" align="center" gap="sm" className="flex-wrap">
          <Button
            testID="community.post-detail.like"
            label={`${post.likedByMe ? 'Đã thích' : 'Thích'} (${post.likeCount})`}
            size="sm"
            variant={post.likedByMe ? 'primary' : 'outline'}
            icon={
              <Icon
                name={post.likedByMe ? 'heart' : 'heart-outline'}
                size="xs"
                tone={post.likedByMe ? 'inverse' : 'brand'}
              />
            }
            onPress={onToggleLike}
          />
          {post.author.accountId && onOpenAuthorProfile ? (
            <Button
              testID="community.post-detail.author-profile"
              label={`Hồ sơ ${post.author.displayName}`}
              size="sm"
              variant="ghost"
              onPress={() => onOpenAuthorProfile(post.author.accountId ?? 0)}
            />
          ) : null}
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

export function CommentsListSection({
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

export function CommentComposerCard({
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

export function DetailModalHeader({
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
