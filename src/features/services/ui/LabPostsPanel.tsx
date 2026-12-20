import { useQuery } from '@tanstack/react-query';
import { filmLinkApi, filmLinkQueryKeys } from '@/shared/api';
import { formatDateVn } from '@/shared/lib';
import { Alert, Card, EmptyState, HStack, PhotoGallery, Text, VStack } from '@/shared/ui';
import { mapServiceApiError } from '../model/services';

export type LabPostsPanelProps = {
  readonly labId: number;
  readonly visible: boolean;
};

export function LabPostsPanel({ labId, visible }: LabPostsPanelProps) {
  const postsQuery = useQuery({
    queryKey: filmLinkQueryKeys.community.labFeed(labId, { page: 0, size: 6 }),
    queryFn: () => filmLinkApi.fetchPublicLabPosts(labId, { page: 0, size: 6 }),
    enabled: visible && labId > 0,
  });

  const posts = postsQuery.data?.content ?? [];

  return (
    <VStack testID="services.lab.posts.section" gap="sm">
      <Text variant="heading">Ảnh mẫu từ Lab</Text>

      {postsQuery.isLoading && !postsQuery.data ? (
        <Card testID="services.lab.posts.loading" tone="muted" className="p-3">
          <Text variant="caption" tone="muted">
            Đang tải ảnh mẫu từ Phòng Lab...
          </Text>
        </Card>
      ) : null}

      {postsQuery.error ? (
        <Alert
          testID="services.lab.posts.error"
          tone="danger"
          message={mapServiceApiError(postsQuery.error)}
        />
      ) : null}

      {!postsQuery.isLoading && !postsQuery.error && posts.length === 0 ? (
        <EmptyState
          testID="services.lab.posts.empty"
          title="Chưa có ảnh mẫu"
          description="Phòng Lab chưa đăng tải bộ ảnh mẫu công khai nào."
        />
      ) : null}

      {posts.map((post) => {
        const sortedPhotos = [...post.images].sort((a, b) => a.displayOrder - b.displayOrder);
        const galleryItems = sortedPhotos.map((photo, index) => ({
          id: photo.id,
          uri: photo.url,
          accessibilityLabel: `Ảnh mẫu của Lab #${index + 1}`,
        }));
        const stockLabel = post.filmStock?.name ?? post.filmStockNameText;
        return (
          <Card
            key={post.id}
            testID={`services.lab.posts.card.${post.id}`}
            tone="muted"
            className="p-3"
          >
            <VStack gap="xs">
              <HStack justify="between" align="center" gap="sm">
                <Text variant="caption" className="font-semibold">
                  {stockLabel ?? post.author.displayName}
                </Text>
                <Text variant="caption" tone="muted">
                  {formatDateVn(post.createdAt)}
                </Text>
              </HStack>
              {post.caption ? (
                <Text variant="caption" tone="secondary">
                  {post.caption}
                </Text>
              ) : null}
              {galleryItems.length > 0 ? (
                <PhotoGallery
                  items={galleryItems}
                  testIDPrefix={`services.lab.posts.gallery.${post.id}`}
                  lightboxTitle={`Ảnh mẫu · ${post.lab?.name ?? post.author.displayName}`}
                />
              ) : null}
            </VStack>
          </Card>
        );
      })}
    </VStack>
  );
}
