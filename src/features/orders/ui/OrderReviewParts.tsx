import { Modal, ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import type { CommunityPhotoResponse, LabReviewResponse } from '@/shared/api';
import { ContentStatus } from '@/shared/domain';
import { formatDateTimeVn, formatDateVn, type PickedNegativeAsset } from '@/shared/lib';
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
  MAX_LAB_REVIEW_CONTENT_CHARS,
  MAX_LAB_REVIEW_PHOTOS,
} from '../model/review';

const STAR_VALUES = [1, 2, 3, 4, 5] as const;

function StarRatingPicker({
  rating,
  disabled,
  onSelect,
}: {
  readonly rating: number;
  readonly disabled: boolean;
  readonly onSelect: (star: number) => void;
}) {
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

function ReviewPhotoEditor({
  existingPhotos,
  newPhotos,
  disabled,
  onCapturePhoto,
  onPickPhoto,
  onRemoveExisting,
  onRemoveNew,
}: {
  readonly existingPhotos: readonly CommunityPhotoResponse[];
  readonly newPhotos: readonly PickedNegativeAsset[];
  readonly disabled: boolean;
  readonly onCapturePhoto: () => void;
  readonly onPickPhoto: () => void;
  readonly onRemoveExisting: (photoId: number) => void;
  readonly onRemoveNew: (uri: string) => void;
}) {
  const totalCount = existingPhotos.length + newPhotos.length;
  return (
    <VStack gap="xs">
      <HStack justify="between" align="center" gap="sm" className="flex-wrap">
        <Text variant="secondary" className="font-semibold">
          Ảnh đính kèm ({totalCount}/{MAX_LAB_REVIEW_PHOTOS})
        </Text>
        <HStack gap="xs" align="center" className="flex-wrap">
          <Button
            testID="orders.review.capture-photo"
            label="Chụp ảnh"
            size="sm"
            variant="outline"
            disabled={disabled || totalCount >= MAX_LAB_REVIEW_PHOTOS}
            icon={<Icon name="camera-outline" size="xs" tone="brand" />}
            onPress={onCapturePhoto}
          />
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

export function ReviewComposerModal({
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
  onCapturePhoto,
  onPickPhoto,
  onRemoveExistingPhoto,
  onRemoveNewPhoto,
  onSubmit,
  onClose,
}: {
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
  readonly onCapturePhoto: () => void;
  readonly onPickPhoto: () => void;
  readonly onRemoveExistingPhoto: (photoId: number) => void;
  readonly onRemoveNewPhoto: (uri: string) => void;
  readonly onSubmit: () => void;
  readonly onClose: () => void;
}) {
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
              onCapturePhoto={onCapturePhoto}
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

export function ReviewDisplayCard({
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
