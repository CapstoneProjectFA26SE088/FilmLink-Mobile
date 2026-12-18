import { useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { Modal, ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { filmLinkApi, filmLinkQueryKeys, type LabReviewResponse } from '@/shared/api';
import { authStore } from '@/shared/domain';
import { formatDateTimeVn, getErrorMessage, useStore } from '@/shared/lib';
import { useTheme } from '@/shared/theme';
import { Alert } from './Alert';
import { Badge } from './Badge';
import { Button } from './Button';
import { Card } from './Card';
import { EmptyState } from './EmptyState';
import { Icon } from './Icon';
import { IconButton } from './IconButton';
import { PhotoGallery } from './PhotoGallery';
import { HStack, VStack } from './Stack';
import { Text } from './Text';

export type MyReviewsModalProps = {
  readonly visible: boolean;
  readonly onClose: () => void;
};

function MyReviewCard({ review }: { readonly review: LabReviewResponse }) {
  const galleryItems = review.photos.map((photo, index) => ({
    id: photo.id,
    uri: photo.url,
    accessibilityLabel: `Ảnh đánh giá ${review.labName} #${index + 1}`,
  }));

  return (
    <Card testID={`my-reviews.item.${review.id}`} tone="muted">
      <VStack gap="xs">
        <HStack justify="between" align="center" gap="sm">
          <VStack gap="none" className="min-w-0 flex-1">
            <Text variant="secondary" className="font-semibold" numberOfLines={1}>
              {review.labName}
            </Text>
            {review.orderCode ? (
              <Text variant="caption" tone="muted">
                Đơn {review.orderCode} · {formatDateTimeVn(review.createdAt)}
              </Text>
            ) : (
              <Text variant="caption" tone="muted">
                {formatDateTimeVn(review.createdAt)}
              </Text>
            )}
          </VStack>
          <Badge label={`${review.rating}/5 ★`} tone="brand" />
        </HStack>

        <Text variant="body">{review.content}</Text>

        {galleryItems.length > 0 ? (
          <PhotoGallery
            items={galleryItems}
            testIDPrefix={`my-reviews.photos.${review.id}`}
            lightboxTitle={`Ảnh đánh giá ${review.labName}`}
          />
        ) : null}

        {review.labReply ? (
          <Card tone="default" className="p-2.5">
            <VStack gap="none">
              <Text variant="caption" className="font-semibold">
                Phản hồi từ Phòng Lab
              </Text>
              <Text variant="caption" tone="secondary">
                {review.labReply}
              </Text>
            </VStack>
          </Card>
        ) : null}
      </VStack>
    </Card>
  );
}

function MyReviewsModalContent({ onClose }: { readonly onClose: () => void }) {
  const { palette } = useTheme();
  const insets = useSafeAreaInsets();
  const isAuthenticated = useStore(authStore, (state) => state.isAuthenticated);
  const [page, setPage] = useState(0);

  const reviewsQuery = useQuery({
    queryKey: filmLinkQueryKeys.reviews.mine({ page, size: 20 }),
    queryFn: () => filmLinkApi.fetchMyReviews({ page, size: 20 }),
    enabled: isAuthenticated,
  });

  const reviews = reviewsQuery.data?.content ?? [];
  const totalPages = reviewsQuery.data?.totalPages ?? 0;

  return (
    <View
      testID="my-reviews.modal"
      className="flex-1"
      style={{ backgroundColor: palette.background, paddingTop: insets.top }}
    >
      <View
        className="border-b px-4 py-3"
        style={{ borderColor: palette.border, backgroundColor: palette.surface }}
      >
        <HStack justify="between" align="center" gap="sm">
          <VStack gap="none" className="min-w-0 flex-1">
            <Text variant="heading">Đánh giá của tôi</Text>
            <Text variant="caption" tone="muted" numberOfLines={1}>
              Lịch sử đánh giá Phòng Lab từ các đơn hàng đã hoàn tất
            </Text>
          </VStack>
          <IconButton
            testID="my-reviews.close"
            icon="close-outline"
            accessibilityLabel="Đóng lịch sử đánh giá"
            onPress={onClose}
          />
        </HStack>
      </View>

      <ScrollView
        className="flex-1 px-4 py-4"
        contentContainerStyle={{ paddingBottom: insets.bottom + 24 }}
      >
        <VStack gap="md" className="w-full max-w-lg self-center">
          {reviewsQuery.isLoading ? (
            <Card testID="my-reviews.loading" tone="muted">
              <Text variant="secondary" tone="muted">
                Đang tải đánh giá của bạn...
              </Text>
            </Card>
          ) : null}

          {reviewsQuery.isError ? (
            <VStack gap="sm">
              <Alert
                testID="my-reviews.error"
                tone="danger"
                message={getErrorMessage(reviewsQuery.error)}
              />
              <Button
                testID="my-reviews.retry"
                label="Thử lại"
                variant="outline"
                size="sm"
                onPress={() => void reviewsQuery.refetch()}
              />
            </VStack>
          ) : null}

          {!reviewsQuery.isLoading && !reviewsQuery.isError && reviews.length === 0 ? (
            <EmptyState
              testID="my-reviews.empty"
              title="Bạn chưa gửi đánh giá Phòng Lab nào"
              description="Sau khi xác nhận nhận phim ở đơn hàng đã hoàn tất, bạn có thể gửi đánh giá chất lượng tráng & scan."
              icon={<Icon name="star-outline" size="xl" tone="muted" />}
            />
          ) : null}

          {reviews.map((review) => (
            <MyReviewCard key={review.id} review={review} />
          ))}

          {totalPages > 1 ? (
            <HStack justify="between" align="center" gap="sm">
              <Button
                testID="my-reviews.prev-page"
                label="Trang trước"
                size="sm"
                variant="outline"
                disabled={page === 0}
                onPress={() => setPage((prev) => Math.max(0, prev - 1))}
              />
              <Text variant="caption" tone="muted">
                Trang {page + 1}/{totalPages}
              </Text>
              <Button
                testID="my-reviews.next-page"
                label="Trang sau"
                size="sm"
                variant="outline"
                disabled={!reviewsQuery.data?.hasNext}
                onPress={() => setPage((prev) => prev + 1)}
              />
            </HStack>
          ) : null}
        </VStack>
      </ScrollView>
    </View>
  );
}

export function MyReviewsModal({ visible, onClose }: MyReviewsModalProps) {
  return (
    <Modal visible={visible} animationType="slide" onRequestClose={onClose}>
      {visible ? <MyReviewsModalContent onClose={onClose} /> : null}
    </Modal>
  );
}
