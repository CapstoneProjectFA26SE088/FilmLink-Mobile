import { useQuery } from '@tanstack/react-query';
import { CATALOG_STALE_TIME_MS, filmLinkApi, filmLinkQueryKeys } from '@/shared/api';
import { Badge, HStack, Icon, Text } from '@/shared/ui';

export type LabRatingBadgeProps = {
  readonly labId: number;
  readonly testID: string;
  readonly variant: 'compact' | 'detail';
};

export function LabRatingBadge({ labId, testID, variant }: LabRatingBadgeProps) {
  const summaryQuery = useQuery({
    queryKey: filmLinkQueryKeys.reviews.publicLabSummary(labId),
    queryFn: () => filmLinkApi.fetchPublicLabReviewSummary(labId),
    enabled: labId > 0,
    staleTime: CATALOG_STALE_TIME_MS,
  });

  if (summaryQuery.isLoading || summaryQuery.isError || !summaryQuery.data) {
    return null;
  }

  const { averageRating, reviewCount } = summaryQuery.data;
  const hasRating = averageRating !== null && reviewCount > 0;

  if (variant === 'detail') {
    if (!hasRating || averageRating === null) {
      return <Badge testID={testID} label="Chưa có đánh giá" tone="neutral" />;
    }
    return (
      <Badge
        testID={testID}
        label={`${averageRating.toFixed(1)} ★ · ${reviewCount} đánh giá`}
        tone="warning"
      />
    );
  }

  if (!hasRating || averageRating === null) {
    return (
      <HStack testID={testID} gap="xs" align="center">
        <Icon name="star-outline" size="xs" tone="muted" />
        <Text variant="caption" tone="muted">
          Chưa có đánh giá
        </Text>
      </HStack>
    );
  }

  return (
    <HStack testID={testID} gap="xs" align="center">
      <Icon name="star" size="xs" tone="warning" />
      <Text variant="caption" className="font-semibold">
        {averageRating.toFixed(1)}
      </Text>
      <Text variant="caption" tone="muted">
        {`(${reviewCount})`}
      </Text>
    </HStack>
  );
}
