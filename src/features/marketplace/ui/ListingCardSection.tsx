import { router } from 'expo-router';
import { memo, useRef } from 'react';
import type { ConsignmentListingSummaryResponse } from '@/shared/api';
import { formatVnd } from '@/shared/lib';
import { Badge, Card, HStack, Icon, MediaImage, Text, VStack } from '@/shared/ui';
import { getConditionGradeLabel, getItemTypeLabel } from '../model/marketplace';

export const ListingCardSection = memo(function ListingCardSection({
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
    <Card
      testID={`marketplace.card.${item.id}`}
      onPress={handleOpenDetail}
      accessibilityLabel={`${item.title}, ${formatVnd(item.priceVnd)}`}
      className="flex-1 justify-between p-2.5"
    >
      <VStack gap="xs">
        <MediaImage
          uri={item.thumbnailUrl ?? ''}
          accessibilityLabel={item.title}
          className="h-36 w-full rounded-xl"
          onError={handleImageError}
        />

        <HStack gap="xs" align="center" className="flex-wrap">
          <Badge
            label={getConditionGradeLabel(item.overallGrade)}
            tone={item.overallGrade ? 'success' : 'neutral'}
          />
          <Badge label={getItemTypeLabel(item.itemType)} tone="neutral" />
        </HStack>

        <Text variant="secondary" className="font-semibold leading-5" numberOfLines={2}>
          {item.title}
        </Text>
      </VStack>

      <VStack gap="none" className="pt-2">
        <Text variant="heading" tone="brand" className="font-bold">
          {formatVnd(item.priceVnd)}
        </Text>
        <HStack gap="xs" align="center" className="pt-1">
          <Icon name="shield-checkmark-outline" size="xs" tone="secondary" />
          <Text variant="caption" tone="secondary" className="flex-1 min-w-0" numberOfLines={1}>
            {item.labName ?? `Lab #${item.filmLabId}`}
          </Text>
        </HStack>
        {item.isPickupAtLab ? (
          <Text variant="caption" tone="muted" numberOfLines={1}>
            Nhận tại Lab{item.isDeliveryAvailable ? ' · Có giao' : ''}
          </Text>
        ) : null}
      </VStack>
    </Card>
  );
});
