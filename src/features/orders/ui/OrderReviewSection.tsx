import { useState } from 'react';
import type { CommunityPhotoResponse, LabReviewResponse } from '@/shared/api';
import { ServiceOrderStatus } from '@/shared/domain';
import { usePermissionPrompt } from '@/shared/hooks';
import {
  captureReviewPhotoFromCamera,
  type PickedNegativeAsset,
  pickReviewPhotoFromLibrary,
} from '@/shared/lib';
import { Alert, Button, Card, Icon, PermissionRationaleModal, Text, VStack } from '@/shared/ui';
import {
  formatReviewNotEligibleReason,
  MAX_LAB_REVIEW_PHOTOS,
  mapLabReviewApiError,
  validateLabReviewDraft,
} from '../model/review';
import { useOrderReviewQueries } from '../queries/useOrderReviewQueries';
import { ReviewComposerModal, ReviewDisplayCard } from './OrderReviewParts';

export type OrderReviewSectionProps = {
  readonly orderId: number;
  readonly orderStatus: ServiceOrderStatus;
  readonly labName?: string | null;
};

export function OrderReviewSection({ orderId, orderStatus, labName }: OrderReviewSectionProps) {
  const isClosed = orderStatus === ServiceOrderStatus.CLOSED;

  const [composerOpen, setComposerOpen] = useState(false);
  const [editingReview, setEditingReview] = useState<LabReviewResponse | null>(null);
  const [rating, setRating] = useState(5);
  const [content, setContent] = useState('');
  const [existingPhotos, setExistingPhotos] = useState<readonly CommunityPhotoResponse[]>([]);
  const [newPhotos, setNewPhotos] = useState<readonly PickedNegativeAsset[]>([]);
  const [formError, setFormError] = useState<string | null>(null);
  const { permissionModalProps, ensurePermission } = usePermissionPrompt();

  const { reviewQuery, createMutation, updateMutation, isPending } = useOrderReviewQueries({
    orderId,
    enabled: isClosed,
    onCreated: () => setComposerOpen(false),
    onUpdated: () => {
      setComposerOpen(false);
      setEditingReview(null);
    },
    onError: setFormError,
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

  const handlePickPhoto = () => {
    if (existingPhotos.length + newPhotos.length >= MAX_LAB_REVIEW_PHOTOS) {
      setFormError(`Tổng số ảnh đính kèm tối đa ${MAX_LAB_REVIEW_PHOTOS} ảnh.`);
      return;
    }
    void ensurePermission(
      'photoLibrary',
      () => {
        void (async () => {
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
        })();
      },
      (blocked) => {
        if (!blocked) {
          setFormError('Cần cấp quyền thư viện ảnh để đính kèm ảnh đánh giá.');
        }
      },
    );
  };

  const handleCapturePhoto = () => {
    if (existingPhotos.length + newPhotos.length >= MAX_LAB_REVIEW_PHOTOS) {
      setFormError(`Tổng số ảnh đính kèm tối đa ${MAX_LAB_REVIEW_PHOTOS} ảnh.`);
      return;
    }
    void ensurePermission(
      'camera',
      () => {
        void (async () => {
          const outcome = await captureReviewPhotoFromCamera();
          if (outcome.kind === 'cancelled') {
            return;
          }
          if (outcome.kind !== 'picked') {
            setFormError(outcome.message);
            return;
          }
          setFormError(null);
          setNewPhotos((prev) => [...prev, outcome.asset]);
        })();
      },
      (blocked) => {
        if (!blocked) {
          setFormError('Cần cấp quyền máy ảnh để chụp ảnh đánh giá.');
        }
      },
    );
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
        onCapturePhoto={() => void handleCapturePhoto()}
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
      <PermissionRationaleModal {...permissionModalProps} />
    </VStack>
  );
}
