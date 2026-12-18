import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { Modal, ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import {
  type CommunityPhotoResponse,
  filmLinkApi,
  filmLinkQueryKeys,
  type LabReviewResponse,
} from '@/shared/api';
import { ContentStatus, ServiceOrderStatus } from '@/shared/domain';
import {
  formatDateTimeVn,
  formatDateVn,
  type PickedNegativeAsset,
  pickReviewPhotoFromLibrary,
} from '@/shared/lib';
import { useTheme } from '@/shared/theme';
import {
  Alert,
  Badge,
  Button,
  Card,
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
  canEditLabReview,
  formatReviewNotEligibleReason,
  MAX_LAB_REVIEW_CONTENT_CHARS,
  MAX_LAB_REVIEW_PHOTOS,
  mapLabReviewApiError,
  validateLabReviewDraft,
} from '../model/review';

const STAR_VALUES = [1, 2, 3, 4, 5] as const;

type StarRatingPickerProps = {
  readonly rating: number;
  readonly disabled: boolean;
  readonly onSelect: (star: number) => void;
};

function StarRatingPicker({ rating, disabled, onSelect }: StarRatingPickerProps) {
  return (
    <VStack gap="xs">
      <Text variant="secondary" className="font-semibold">
        Số sao đánh giá ({rating}/5)
      </Text>
      <HStack gap="xs" align="center" className="flex-wrap">
        {STAR_VALUES.map((star) => {
          const active = star <= rating;
          return (
            <Button
              key={star}
              testID={`orders.review.star.${star}`}
              label={`${star} ★`}
              size="sm"
              variant={active ? 'primary' : 'outline'}
              disabled={disabled}
              onPress={() => onSelect(star)}
            />
          );
        })}
      </HStack>
    </VStack>
  );
}

type ReviewPhotoEditorProps = {
  readonly existingPhotos: readonly CommunityPhotoResponse[];
  readonly newPhotos: readonly PickedNegativeAsset[];
  readonly disabled: boolean;
  readonly onPickPhoto: () => void;
  readonly onRemoveExisting: (photoId: number) => void;
  readonly onRemoveNew: (uri: string) => void;
};

function ReviewPhotoEditor({
  existingPhotos,
  newPhotos,
  disabled,
  onPickPhoto,
  onRemoveExisting,
  onRemoveNew,
}: ReviewPhotoEditorProps) {
  const totalCount = existingPhotos.length + newPhotos.length;
  return (
    <VStack gap="xs">
      <HStack justify="between" align="center" gap="sm">
        <Text variant="secondary" className="font-semibold">
          Ảnh đính kèm ({totalCount}/{MAX_LAB_REVIEW_PHOTOS})
        </Text>
        <Button
          testID="orders.review.pick-photo"
          label="Chọn ảnh"
          size="sm"
          variant="outline"
          disabled={disabled || totalCount >= MAX_LAB_REVIEW_PHOTOS}
          icon={<Icon name="images-outline" size="xs" tone="brand" />}
          onPress={onPickPhoto}
        />
      </HStack>

      {existingPhotos.length > 0 ? (
        <VStack gap="xs">
          {existingPhotos.map((photo, index) => (
            <Card key={photo.id} tone="muted" className="p-2.5">
              <HStack justify="between" align="center" gap="sm">
                <HStack align="center" gap="sm" className="min-w-0 flex-1">
                  <MediaImage
                    uri={photo.url}
                    accessibilityLabel={`Ảnh đánh giá hiện có #${index + 1}`}
                    className="h-12 w-12 rounded-lg"
                  />
                  <Text variant="caption" tone="secondary" className="min-w-0 shrink">
                    Ảnh đã tải #{index + 1}
                  </Text>
                </HStack>
                <Button
                  testID={`orders.review.photo-remove-existing.${photo.id}`}
                  label="Gỡ ảnh"
                  size="sm"
                  variant="ghost"
                  disabled={disabled}
                  onPress={() => onRemoveExisting(photo.id)}
                />
              </HStack>
            </Card>
          ))}
        </VStack>
      ) : null}

      {newPhotos.length > 0 ? (
        <VStack gap="xs">
          {newPhotos.map((photo, index) => (
            <Card key={`${photo.uri}-${photo.name}`} tone="muted" className="p-2.5">
              <HStack justify="between" align="center" gap="sm">
                <HStack align="center" gap="sm" className="min-w-0 flex-1">
                  <MediaImage
                    uri={photo.uri}
                    accessibilityLabel={`Ảnh đánh giá mới #${index + 1}`}
                    className="h-12 w-12 rounded-lg"
                  />
                  <Text
                    variant="caption"
                    tone="secondary"
                    className="min-w-0 shrink"
                    numberOfLines={1}
                  >
                    {photo.name}
                  </Text>
                </HStack>
                <Button
                  testID={`orders.review.photo-remove-new.${index}`}
                  label="Xóa"
                  size="sm"
                  variant="ghost"
                  disabled={disabled}
                  onPress={() => onRemoveNew(photo.uri)}
                />
              </HStack>
            </Card>
          ))}
        </VStack>
      ) : null}
    </VStack>
  );
}

type ReviewComposerModalProps = {
  readonly visible: boolean;
  readonly isEdit: boolean;
  readonly labLabel: string;
  readonly rating: number;
  readonly content: string;
  readonly existingPhotos: readonly CommunityPhotoResponse[];
  readonly newPhotos: readonly PickedNegativeAsset[];
  readonly formError: string | null;
  readonly isPending: boolean;
  readonly onChangeRating: (rating: number) => void;
  readonly onChangeContent: (content: string) => void;
  readonly onPickPhoto: () => void;
  readonly onRemoveExistingPhoto: (photoId: number) => void;
  readonly onRemoveNewPhoto: (uri: string) => void;
  readonly onSubmit: () => void;
  readonly onClose: () => void;
};

function ReviewComposerModal({
  visible,
  isEdit,
  labLabel,
  rating,
  content,
  existingPhotos,
  newPhotos,
  formError,
  isPending,
  onChangeRating,
  onChangeContent,
  onPickPhoto,
  onRemoveExistingPhoto,
  onRemoveNewPhoto,
  onSubmit,
  onClose,
}: ReviewComposerModalProps) {
  const { palette } = useTheme();
  const insets = useSafeAreaInsets();

  return (
    <Modal visible={visible} animationType="slide" onRequestClose={onClose}>
      <View
        testID="orders.review.composer"
        className="flex-1"
        style={{ backgroundColor: palette.background, paddingTop: insets.top }}
      >
        <View
          className="border-b px-4 py-3"
          style={{ borderColor: palette.border, backgroundColor: palette.surface }}
        >
          <HStack justify="between" align="center" gap="sm">
            <VStack gap="none" className="min-w-0 flex-1">
              <Text variant="heading">
                {isEdit ? 'Chỉnh sửa đánh giá Phòng Lab' : 'Đánh giá Phòng Lab'}
              </Text>
              <Text variant="caption" tone="muted" numberOfLines={1}>
                {labLabel}
              </Text>
            </VStack>
            <IconButton
              testID="orders.review.cancel"
              icon="close-outline"
              accessibilityLabel="Đóng biểu mẫu đánh giá"
              onPress={onClose}
            />
          </HStack>
        </View>

        <ScrollView
          className="flex-1 px-4 py-4"
          contentContainerStyle={{ paddingBottom: insets.bottom + 24 }}
        >
          <VStack gap="md" className="w-full max-w-lg self-center">
            {formError ? (
              <Alert testID="orders.review.form-error" tone="danger" message={formError} />
            ) : null}

            <StarRatingPicker rating={rating} disabled={isPending} onSelect={onChangeRating} />

            <Input
              testID="orders.review.content"
              label="Nhận xét chi tiết (từ 20 ký tự)"
              placeholder="Chia sẻ trải nghiệm về chất lượng tráng, scan, đóng gói và thời gian trả ảnh..."
              value={content}
              onChangeText={onChangeContent}
              multiline
              helperText={`${content.trim().length}/${MAX_LAB_REVIEW_CONTENT_CHARS} ký tự`}
            />

            <ReviewPhotoEditor
              existingPhotos={existingPhotos}
              newPhotos={newPhotos}
              disabled={isPending}
              onPickPhoto={onPickPhoto}
              onRemoveExisting={onRemoveExistingPhoto}
              onRemoveNew={onRemoveNewPhoto}
            />

            <Button
              testID="orders.review.submit"
              label={
                isPending
                  ? 'Đang lưu...'
                  : isEdit
                    ? 'Lưu thay đổi đánh giá'
                    : 'Gửi đánh giá Phòng Lab'
              }
              variant="primary"
              loading={isPending}
              disabled={isPending}
              onPress={onSubmit}
            />
          </VStack>
        </ScrollView>
      </View>
    </Modal>
  );
}

function resolveReviewCardBadge(review: LabReviewResponse): {
  readonly label: string;
  readonly tone: 'success' | 'warning' | 'danger' | 'neutral';
} {
  if (review.status !== ContentStatus.VISIBLE) {
    return { label: 'Đã bị ẩn bởi kiểm duyệt', tone: 'warning' };
  }
  if (canEditLabReview(review)) {
    return { label: `Sửa đến ${formatDateVn(review.editableUntil)}`, tone: 'success' };
  }
  return { label: 'Đã hết hạn chỉnh sửa', tone: 'neutral' };
}

function ReviewDisplayCard({
  review,
  onStartEdit,
}: {
  readonly review: LabReviewResponse;
  readonly onStartEdit: (review: LabReviewResponse) => void;
}) {
  const badge = resolveReviewCardBadge(review);
  const editable = canEditLabReview(review);
  const galleryItems = review.photos.map((photo, index) => ({
    id: photo.id,
    uri: photo.url,
    accessibilityLabel: `Ảnh đánh giá #${index + 1}`,
  }));

  return (
    <Card testID="orders.review.card" tone="muted" className="p-3">
      <VStack gap="xs">
        <HStack justify="between" align="center" gap="sm" className="flex-wrap">
          <HStack align="center" gap="xs">
            <Icon name="star" size="xs" tone="warning" />
            <Text variant="secondary" className="font-semibold">
              Đánh giá của bạn: {review.rating}/5 sao
            </Text>
          </HStack>
          <Badge label={badge.label} tone={badge.tone} />
        </HStack>

        <Text variant="body">{review.content}</Text>

        {galleryItems.length > 0 ? (
          <PhotoGallery
            items={galleryItems}
            testIDPrefix="orders.review.photos"
            lightboxTitle={`Ảnh đánh giá ${review.labName}`}
          />
        ) : null}

        {review.labReply ? (
          <Card tone="default" className="p-2.5">
            <VStack gap="none">
              <Text variant="caption" className="font-semibold">
                Phản hồi từ {review.labName}
              </Text>
              <Text variant="caption" tone="secondary">
                {review.labReply}
              </Text>
              {review.labRepliedAt ? (
                <Text variant="caption" tone="muted">
                  {formatDateTimeVn(review.labRepliedAt)}
                </Text>
              ) : null}
            </VStack>
          </Card>
        ) : null}

        {editable ? (
          <Button
            testID="orders.review.edit"
            label="Chỉnh sửa đánh giá"
            size="sm"
            variant="outline"
            onPress={() => onStartEdit(review)}
          />
        ) : null}
      </VStack>
    </Card>
  );
}

export type OrderReviewSectionProps = {
  readonly orderId: number;
  readonly orderStatus: ServiceOrderStatus;
  readonly labName?: string | null;
};

export function OrderReviewSection({ orderId, orderStatus, labName }: OrderReviewSectionProps) {
  const queryClient = useQueryClient();
  const isClosed = orderStatus === ServiceOrderStatus.CLOSED;

  const [composerOpen, setComposerOpen] = useState(false);
  const [editingReview, setEditingReview] = useState<LabReviewResponse | null>(null);
  const [rating, setRating] = useState(5);
  const [content, setContent] = useState('');
  const [existingPhotos, setExistingPhotos] = useState<readonly CommunityPhotoResponse[]>([]);
  const [newPhotos, setNewPhotos] = useState<readonly PickedNegativeAsset[]>([]);
  const [formError, setFormError] = useState<string | null>(null);

  const reviewQuery = useQuery({
    queryKey: filmLinkQueryKeys.reviews.byOrder(orderId),
    queryFn: () => filmLinkApi.fetchOrderReview(orderId),
    enabled: isClosed,
  });

  const invalidateReviews = async () => {
    await Promise.all([
      queryClient.invalidateQueries({ queryKey: filmLinkQueryKeys.reviews.byOrder(orderId) }),
      queryClient.invalidateQueries({ queryKey: filmLinkQueryKeys.reviews.mine() }),
      queryClient.invalidateQueries({ queryKey: filmLinkQueryKeys.reviews.all }),
    ]);
  };

  const createMutation = useMutation({
    mutationFn: (input: {
      readonly rating: number;
      readonly content: string;
      readonly photos: readonly PickedNegativeAsset[];
    }) =>
      filmLinkApi.createOrderReview(
        orderId,
        { rating: input.rating, content: input.content },
        input.photos.map((photo) => ({
          uri: photo.uri,
          name: photo.name,
          type: photo.mimeType,
          ...(photo.blob ? { blob: photo.blob } : {}),
        })),
      ),
    onSuccess: async () => {
      setComposerOpen(false);
      await invalidateReviews();
    },
    onError: (error) => {
      setFormError(mapLabReviewApiError(error));
    },
  });

  const updateMutation = useMutation({
    mutationFn: (input: {
      readonly reviewId: number;
      readonly rating: number;
      readonly content: string;
      readonly keepPhotoIds: readonly number[];
      readonly photos: readonly PickedNegativeAsset[];
    }) =>
      filmLinkApi.updateLabReview(
        input.reviewId,
        { rating: input.rating, content: input.content, keepPhotoIds: [...input.keepPhotoIds] },
        input.photos.map((photo) => ({
          uri: photo.uri,
          name: photo.name,
          type: photo.mimeType,
          ...(photo.blob ? { blob: photo.blob } : {}),
        })),
      ),
    onSuccess: async () => {
      setComposerOpen(false);
      setEditingReview(null);
      await invalidateReviews();
    },
    onError: (error) => {
      setFormError(mapLabReviewApiError(error));
    },
  });

  if (!isClosed) {
    return null;
  }

  const openCreateComposer = () => {
    setEditingReview(null);
    setRating(5);
    setContent('');
    setExistingPhotos([]);
    setNewPhotos([]);
    setFormError(null);
    setComposerOpen(true);
  };

  const openEditComposer = (review: LabReviewResponse) => {
    setEditingReview(review);
    setRating(review.rating);
    setContent(review.content);
    setExistingPhotos(review.photos);
    setNewPhotos([]);
    setFormError(null);
    setComposerOpen(true);
  };

  const handlePickPhoto = async () => {
    if (existingPhotos.length + newPhotos.length >= MAX_LAB_REVIEW_PHOTOS) {
      setFormError(`Tổng số ảnh đính kèm tối đa ${MAX_LAB_REVIEW_PHOTOS} ảnh.`);
      return;
    }
    const outcome = await pickReviewPhotoFromLibrary();
    if (outcome.kind === 'cancelled') {
      return;
    }
    if (outcome.kind !== 'picked') {
      setFormError(outcome.message);
      return;
    }
    setFormError(null);
    setNewPhotos((prev) => [...prev, outcome.asset]);
  };

  const handleSubmit = () => {
    const localError = validateLabReviewDraft({
      rating,
      content,
      keptPhotoCount: existingPhotos.length,
      newPhotoCount: newPhotos.length,
    });
    if (localError) {
      setFormError(localError);
      return;
    }
    setFormError(null);
    const trimmedContent = content.trim();
    if (editingReview) {
      updateMutation.mutate({
        reviewId: editingReview.id,
        rating,
        content: trimmedContent,
        keepPhotoIds: existingPhotos.map((photo) => photo.id),
        photos: newPhotos,
      });
      return;
    }
    createMutation.mutate({
      rating,
      content: trimmedContent,
      photos: newPhotos,
    });
  };

  const isPending = createMutation.isPending || updateMutation.isPending;

  return (
    <VStack gap="xs">
      {reviewQuery.isLoading ? (
        <Card testID="orders.review.loading" tone="muted" className="p-3">
          <Text variant="caption" tone="muted">
            Đang kiểm tra trạng thái đánh giá đơn hàng...
          </Text>
        </Card>
      ) : null}

      {reviewQuery.isError ? (
        <VStack gap="xs">
          <Alert
            testID="orders.review.error"
            tone="danger"
            message={mapLabReviewApiError(reviewQuery.error)}
          />
          <Button
            testID="orders.review.retry"
            label="Thử lại"
            size="sm"
            variant="outline"
            onPress={() => void reviewQuery.refetch()}
          />
        </VStack>
      ) : null}

      {reviewQuery.data?.kind === 'not_found' && !reviewQuery.data.canReview ? (
        <Alert
          testID="orders.review.not-eligible"
          tone="info"
          message={formatReviewNotEligibleReason(reviewQuery.data.reasonIfNot)}
        />
      ) : null}

      {reviewQuery.data?.kind === 'not_found' && reviewQuery.data.canReview ? (
        <Card tone="muted" className="p-3">
          <VStack gap="xs">
            <Text variant="secondary" className="font-semibold">
              Chia sẻ trải nghiệm với Phòng Lab
            </Text>
            <Text variant="caption" tone="muted">
              Đánh giá giúp cộng đồng chọn đúng phòng Lab uy tín cho cuộn phim tiếp theo.
            </Text>
            <Button
              testID="orders.review.open-composer"
              label="Đánh giá Phòng Lab"
              size="sm"
              variant="primary"
              icon={<Icon name="star-outline" size="xs" tone="inverse" />}
              onPress={openCreateComposer}
            />
          </VStack>
        </Card>
      ) : null}

      {reviewQuery.data?.kind === 'found' ? (
        <ReviewDisplayCard review={reviewQuery.data.review} onStartEdit={openEditComposer} />
      ) : null}

      <ReviewComposerModal
        visible={composerOpen}
        isEdit={editingReview !== null}
        labLabel={editingReview?.labName ?? labName ?? 'Phòng Lab đối tác'}
        rating={rating}
        content={content}
        existingPhotos={existingPhotos}
        newPhotos={newPhotos}
        formError={formError}
        isPending={isPending}
        onChangeRating={setRating}
        onChangeContent={(text) => {
          setContent(text);
          if (formError) {
            setFormError(null);
          }
        }}
        onPickPhoto={() => void handlePickPhoto()}
        onRemoveExistingPhoto={(photoId) =>
          setExistingPhotos((prev) => prev.filter((item) => item.id !== photoId))
        }
        onRemoveNewPhoto={(uri) => setNewPhotos((prev) => prev.filter((item) => item.uri !== uri))}
        onSubmit={handleSubmit}
        onClose={() => {
          setComposerOpen(false);
          setFormError(null);
        }}
      />
    </VStack>
  );
}
