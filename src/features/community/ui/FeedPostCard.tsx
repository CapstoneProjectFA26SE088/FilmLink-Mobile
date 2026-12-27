import { memo, useState } from 'react';
import { View } from 'react-native';
import type { FeedPostResponse } from '@/shared/api';
import { formatDateVn } from '@/shared/lib';
import { useTheme } from '@/shared/theme';
import {
  Badge,
  Button,
  Card,
  HStack,
  Icon,
  MediaImage,
  PhotoGallery,
  Text,
  VStack,
} from '@/shared/ui';
import { getPostStatusMeta, getRoleBadgeMeta, resolveAuthorInitials } from '../model/community';

export type FeedPostCardProps = {
  readonly post: FeedPostResponse;
  readonly showStatus?: boolean;
  readonly isLikePending?: boolean;
  readonly isDeletePending?: boolean;
  readonly onToggleLike: (post: FeedPostResponse) => void;
  readonly onOpenComments: (post: FeedPostResponse) => void;
  readonly onEdit?: (post: FeedPostResponse) => void;
  readonly onDelete?: (post: FeedPostResponse) => void;
  readonly onReport?: (post: FeedPostResponse) => void;
};

function buildPostMetaParts(post: FeedPostResponse): readonly string[] {
  const stockLabel = post.filmStock?.name ?? post.filmStockNameText;
  const parts: string[] = [];
  if (stockLabel) {
    parts.push(stockLabel);
  }
  if (post.camera) {
    parts.push(post.camera);
  }
  if (post.lab?.name) {
    parts.push(`Lab: ${post.lab.name}`);
  }
  return parts;
}

function PostAuthorHeader({
  post,
  showStatus,
}: {
  readonly post: FeedPostResponse;
  readonly showStatus: boolean;
}) {
  const { palette } = useTheme();
  const roleBadge = getRoleBadgeMeta(post.author.role);
  const statusMeta = getPostStatusMeta(post.status);

  return (
    <HStack justify="between" align="center" gap="sm">
      <HStack align="center" gap="sm" className="min-w-0 flex-1">
        {post.author.avatarUrl ? (
          <MediaImage
            uri={post.author.avatarUrl}
            accessibilityLabel={post.author.displayName}
            className="h-9 w-9 rounded-full"
          />
        ) : (
          <View
            className="h-9 w-9 items-center justify-center rounded-full border"
            style={{ backgroundColor: palette.brandSoft, borderColor: palette.brand }}
          >
            <Text variant="caption" tone="brand" className="font-semibold">
              {resolveAuthorInitials(post.author.displayName)}
            </Text>
          </View>
        )}
        <VStack gap="none" className="min-w-0 flex-1">
          <HStack align="center" gap="xs" className="flex-wrap">
            <Text variant="secondary" className="font-semibold" numberOfLines={1}>
              {post.author.displayName}
            </Text>
            {roleBadge ? <Badge label={roleBadge.label} tone={roleBadge.tone} /> : null}
          </HStack>
          <Text variant="caption" tone="muted">
            {formatDateVn(post.createdAt)}
          </Text>
        </VStack>
      </HStack>
      {showStatus ? <Badge label={statusMeta.label} tone={statusMeta.tone} /> : null}
    </HStack>
  );
}

function PostActionRow({
  post,
  isLikePending,
  isDeletePending,
  onToggleLike,
  onOpenComments,
  onEdit,
  onRequestDelete,
  onReport,
}: {
  readonly post: FeedPostResponse;
  readonly isLikePending: boolean;
  readonly isDeletePending: boolean;
  readonly onToggleLike: (post: FeedPostResponse) => void;
  readonly onOpenComments: (post: FeedPostResponse) => void;
  readonly onEdit?: (post: FeedPostResponse) => void;
  readonly onRequestDelete?: () => void;
  readonly onReport?: (post: FeedPostResponse) => void;
}) {
  return (
    <HStack justify="between" align="center" gap="xs" className="flex-wrap pt-1">
      <HStack align="center" gap="xs">
        <Button
          testID={`community.feed.like.${post.id}`}
          label={`${post.likeCount}`}
          size="sm"
          variant={post.likedByMe ? 'primary' : 'outline'}
          disabled={isLikePending || post.status !== 'VISIBLE'}
          icon={
            <Icon
              name={post.likedByMe ? 'heart' : 'heart-outline'}
              size="xs"
              tone={post.likedByMe ? 'inverse' : 'brand'}
            />
          }
          onPress={() => onToggleLike(post)}
        />
        <Button
          testID={`community.feed.comment.${post.id}`}
          label={`${post.commentCount}`}
          size="sm"
          variant="outline"
          icon={<Icon name="chatbubble-outline" size="xs" tone="muted" />}
          onPress={() => onOpenComments(post)}
        />
      </HStack>

      <HStack align="center" gap="xs">
        {post.editable && onEdit ? (
          <Button
            testID={`community.feed.edit.${post.id}`}
            label="Sửa"
            size="sm"
            variant="ghost"
            onPress={() => onEdit(post)}
          />
        ) : null}
        {post.editable && onRequestDelete ? (
          <Button
            testID={`community.feed.delete.${post.id}`}
            label="Xóa"
            size="sm"
            variant="ghost"
            disabled={isDeletePending}
            onPress={onRequestDelete}
          />
        ) : null}
        {!post.editable && onReport ? (
          <Button
            testID={`community.feed.report.${post.id}`}
            label="Báo cáo"
            size="sm"
            variant="ghost"
            icon={<Icon name="flag-outline" size="xs" tone="muted" />}
            onPress={() => onReport(post)}
          />
        ) : null}
      </HStack>
    </HStack>
  );
}

export const FeedPostCard = memo(function FeedPostCard({
  post,
  showStatus = false,
  isLikePending = false,
  isDeletePending = false,
  onToggleLike,
  onOpenComments,
  onEdit,
  onDelete,
  onReport,
}: FeedPostCardProps) {
  const [confirmDelete, setConfirmDelete] = useState(false);

  const metaParts = buildPostMetaParts(post);
  const sortedPhotos = [...post.images].sort((a, b) => a.displayOrder - b.displayOrder);
  const galleryItems = sortedPhotos.map((photo, index) => ({
    id: photo.id,
    uri: photo.url,
    accessibilityLabel: `Ảnh bài đăng của ${post.author.displayName} #${index + 1}`,
  }));

  return (
    <Card testID={`community.feed.card.${post.id}`} tone="default">
      <VStack gap="sm">
        <PostAuthorHeader post={post} showStatus={showStatus} />

        {post.caption ? <Text variant="body">{post.caption}</Text> : null}

        {metaParts.length > 0 ? (
          <Card tone="muted" className="px-3 py-2">
            <HStack align="center" gap="xs" className="flex-wrap">
              <Icon name="camera-outline" size="xs" tone="brand" />
              <Text variant="caption" tone="secondary" className="min-w-0 flex-1">
                {metaParts.join(' · ')}
              </Text>
            </HStack>
          </Card>
        ) : null}

        {galleryItems.length > 0 ? (
          <PhotoGallery
            items={galleryItems}
            testIDPrefix={`community.feed.gallery.${post.id}`}
            lightboxTitle={`Ảnh của ${post.author.displayName}`}
          />
        ) : null}

        <PostActionRow
          post={post}
          isLikePending={isLikePending}
          isDeletePending={isDeletePending}
          onToggleLike={onToggleLike}
          onOpenComments={onOpenComments}
          onEdit={onEdit}
          onRequestDelete={onDelete ? () => setConfirmDelete(true) : undefined}
          onReport={onReport}
        />

        {confirmDelete && onDelete ? (
          <Card tone="warning" className="p-3">
            <VStack gap="xs">
              <Text variant="caption" className="font-semibold">
                Xác nhận xóa bài đăng khỏi bảng tin cộng đồng?
              </Text>
              <HStack gap="xs" justify="end">
                <Button
                  testID={`community.feed.delete-cancel.${post.id}`}
                  label="Hủy"
                  size="sm"
                  variant="outline"
                  onPress={() => setConfirmDelete(false)}
                />
                <Button
                  testID={`community.feed.delete-confirm.${post.id}`}
                  label={isDeletePending ? 'Đang xóa...' : 'Xóa bài'}
                  size="sm"
                  variant="danger"
                  loading={isDeletePending}
                  disabled={isDeletePending}
                  onPress={() => {
                    setConfirmDelete(false);
                    onDelete(post);
                  }}
                />
              </HStack>
            </VStack>
          </Card>
        ) : null}
      </VStack>
    </Card>
  );
});
