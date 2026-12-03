import { router } from 'expo-router';
import { useRef } from 'react';
import type { ConsignmentListingSummaryResponse } from '@/shared/api';
import { formatDateVn, formatVnd } from '@/shared/lib';
import { Badge, Button, Card, HStack, MediaImage, Text, VStack } from '@/shared/ui';
import { getConditionGradeLabel, getItemTypeLabel } from '../model/marketplace';

export function ListingCardSection({
  item,
  onExpiredMedia,
}: {
  readonly item: ConsignmentListingSummaryResponse;
  readonly onExpiredMedia?: () => void;
}) {
  const retriedUrlsRef = useRef<Set<string>>(new Set());

  const handleImageError = () => {
    const uri = item.thumbnailUrl;
    if (!uri || retriedUrlsRef.current.has(uri)) {
      return;
    }
    retriedUrlsRef.current.add(uri);
    onExpiredMedia?.();
  };

  const handleOpenDetail = () => {
    router.push({ pathname: '/marketplace/[listingId]', params: { listingId: String(item.id) } });
  };

  return (
    <Card>
      <VStack gap="sm">
        <MediaImage
          uri={item.thumbnailUrl ?? ''}
          accessibilityLabel={item.title}
          onError={handleImageError}
        />

        <HStack justify="between" align="center" gap="xs" className="flex-wrap">
          <Badge
            label={getConditionGradeLabel(item.overallGrade)}
            tone={item.overallGrade ? 'success' : 'neutral'}
          />
          <Badge label={getItemTypeLabel(item.itemType)} tone="neutral" />
          <Badge label={item.labName ?? `Lab #${item.filmLabId}`} tone="info" />
        </HStack>

        <Text variant="heading">{item.title}</Text>
        <Text variant="section" tone="brand">
          {formatVnd(item.priceVnd)}
        </Text>

        <HStack gap="xs" className="flex-wrap">
          {item.isPickupAtLab ? <Badge label="Nhận tại Lab" tone="brand" /> : null}
          {item.isDeliveryAvailable ? <Badge label="Có hỗ trợ giao" tone="surface" /> : null}
        </HStack>

        <Text variant="caption" tone="muted">
          Hạn ký gửi đến {formatDateVn(item.expiresAt)}
        </Text>

        <Button
          testID={`marketplace.detail-btn.${item.id}`}
          label="Xem kiểm định & Mua"
          size="sm"
          variant="primary"
          onPress={handleOpenDetail}
        />
      </VStack>
    </Card>
  );
}
