import { View } from 'react-native';
import type { LabReviewResponse, LabReviewSummaryResponse } from '@/shared/api';
import { formatDateTimeVn, formatDateVn, formatInitials } from '@/shared/lib';
import { useTheme } from '@/shared/theme';
import {
  Badge,
  Button,
  Card,
  EmptyState,
  type FilterChipOption,
  HStack,
  Icon,
  MediaImage,
  PhotoGallery,
  Text,
  VStack,
} from '@/shared/ui';

export type RatingFilterValue = 'all' | '5' | '4' | '3' | '2' | '1';

export const RATING_FILTER_OPTIONS: readonly FilterChipOption<RatingFilterValue>[] = [
  { value: 'all', label: 'Tất cả' },
  { value: '5', label: '5★' },
  { value: '4', label: '4★' },
  { value: '3', label: '3★' },
  { value: '2', label: '2★' },
  { value: '1', label: '1★' },
];

const STAR_DISTRIBUTION_ORDER = ['5', '4', '3', '2', '1'] as const;

export function parseRatingFilter(value: RatingFilterValue): number | undefined {
  if (value === 'all') {
    return undefined;
  }
  return Number.parseInt(value, 10);
}

function resolveReviewerInitials(displayName: string): string {
  return formatInitials(displayName, { singleWordMode: 'two-chars', locale: 'en-US' });
}

function isAuthorSelf(
  authorId: number | null | undefined,
  currentUserId: string | number | null,
): boolean {
  return (
    authorId !== null &&
    authorId !== undefined &&
    currentUserId !== null &&
    String(authorId) === String(currentUserId)
  );
}

export function LabReviewsSummaryCard({ summary }: { readonly summary: LabReviewSummaryResponse }) {
  const { palette } = useTheme();
  const totalCount = summary.reviewCount;
  const hasAverage = summary.averageRating !== null && totalCount > 0;

  return (
    <Card testID="services.lab.reviews.summary" tone="muted" className="p-3">
      <HStack align="center" gap="md">
        <VStack gap="none" className="items-center pr-2">
          <Text variant="title" tone={hasAverage ? 'brand' : 'muted'}>
            {hasAverage && summary.averageRating !== null ? summary.averageRating.toFixed(1) : '—'}
          </Text>
          <HStack align="center" gap="xs">
            <Icon name="star" size="xs" tone={hasAverage ? 'warning' : 'muted'} />
            <Text variant="caption" tone="muted">
              {hasAverage ? `${totalCount} đánh giá` : 'Chưa có đánh giá'}
            </Text>
          </HStack>
        </VStack>

        <VStack gap="xs" className="min-w-0 flex-1">
          {STAR_DISTRIBUTION_ORDER.map((starKey) => {
            const count = summary.distribution[starKey];
            const ratioPct = totalCount > 0 ? Math.round((count / totalCount) * 100) : 0;
            return (
              <HStack key={starKey} align="center" gap="xs">
                <Text variant="caption" tone="secondary" className="w-7">
                  {starKey}★
                </Text>
                <View
                  className="h-2 flex-1 overflow-hidden rounded-full"
                  style={{ backgroundColor: palette.border }}
                >
                  <View
                    className="h-full rounded-full"
                    style={{
                      backgroundColor: palette.brand,
                      width: `${ratioPct}%`,
                    }}
                  />
                </View>
                <Text variant="caption" tone="muted" className="w-7 text-right">
                  {count}
                </Text>
              </HStack>
            );
          })}
        </VStack>
      </HStack>
    </Card>
  );
}

function LabReviewItemCard({
  review,
  canReport,
  onReport,
  onOpenAuthorProfile,
}: {
  readonly review: LabReviewResponse;
  readonly canReport: boolean;
  readonly onReport: (review: LabReviewResponse) => void;
  readonly onOpenAuthorProfile?: (accountId: number) => void;
}) {
  const { palette } = useTheme();
  const authorAccountId = review.author.accountId ?? review.author.id ?? null;
  const galleryItems = review.photos.map((photo, index) => ({
    id: photo.id,
    uri: photo.url,
    accessibilityLabel: `Ảnh đánh giá ${review.author.displayName} #${index + 1}`,
  }));

  return (
    <Card tone="muted" className="p-3">
      <VStack gap="xs">
        <HStack justify="between" align="center" gap="sm">
          <HStack align="center" gap="sm" className="min-w-0 flex-1">
            {review.author.avatarUrl ? (
              <MediaImage
                uri={review.author.avatarUrl}
                accessibilityLabel={review.author.displayName}
                className="h-8 w-8 rounded-full"
              />
            ) : (
              <View
                className="h-8 w-8 items-center justify-center rounded-full border"
                style={{ backgroundColor: palette.brandSoft, borderColor: palette.brand }}
              >
                <Text variant="caption" tone="brand" className="font-semibold">
                  {resolveReviewerInitials(review.author.displayName)}
                </Text>
              </View>
            )}
            <VStack gap="none" className="min-w-0 flex-1">
              <Text variant="secondary" className="font-semibold" numberOfLines={1}>
                {review.author.displayName}
              </Text>
              <Text variant="caption" tone="muted">
                {formatDateVn(review.createdAt)}
              </Text>
            </VStack>
          </HStack>
          <Badge label={`${review.rating}/5 ★`} tone="brand" />
        </HStack>

        <Text variant="body">{review.content}</Text>

        {galleryItems.length > 0 ? (
          <PhotoGallery
            items={galleryItems}
            testIDPrefix={`services.lab.reviews.photos.${review.id}`}
            lightboxTitle={`Ảnh đánh giá từ ${review.author.displayName}`}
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
              {review.labRepliedAt ? (
                <Text variant="caption" tone="muted">
                  {formatDateTimeVn(review.labRepliedAt)}
                </Text>
              ) : null}
            </VStack>
          </Card>
        ) : null}

        {canReport || (authorAccountId && onOpenAuthorProfile) ? (
          <HStack justify="between" align="center" gap="xs" className="flex-wrap">
            {authorAccountId && onOpenAuthorProfile ? (
              <Button
                testID={`services.lab.reviews.author.${review.id}`}
                label="Xem hồ sơ"
                size="sm"
                variant="ghost"
                onPress={() => onOpenAuthorProfile(authorAccountId)}
              />
            ) : (
              <View />
            )}
            {canReport ? (
              <Button
                testID={`services.lab.reviews.report.${review.id}`}
                label="Báo cáo vi phạm"
                size="sm"
                variant="ghost"
                icon={<Icon name="flag-outline" size="xs" tone="muted" />}
                onPress={() => onReport(review)}
              />
            ) : null}
          </HStack>
        ) : null}
      </VStack>
    </Card>
  );
}

export function LabReviewsListContent({
  reviews,
  isLoading,
  hasError,
  page,
  totalPages,
  hasNext,
  currentUserId,
  onPrevPage,
  onNextPage,
  onReport,
  onOpenAuthorProfile,
}: {
  readonly reviews: readonly LabReviewResponse[];
  readonly isLoading: boolean;
  readonly hasError: boolean;
  readonly page: number;
  readonly totalPages: number;
  readonly hasNext: boolean;
  readonly currentUserId: string | number | null;
  readonly onPrevPage: () => void;
  readonly onNextPage: () => void;
  readonly onReport: (review: LabReviewResponse) => void;
  readonly onOpenAuthorProfile?: (accountId: number) => void;
}) {
  if (isLoading) {
    return (
      <Card tone="muted" className="p-3">
        <Text variant="caption" tone="muted">
          Đang tải danh sách đánh giá...
        </Text>
      </Card>
    );
  }
  if (!hasError && reviews.length === 0) {
    return (
      <EmptyState
        testID="services.lab.reviews.empty"
        title="Chưa có đánh giá phù hợp"
        description="Thử chọn bộ lọc sao khác hoặc đặt lịch trải nghiệm tại Phòng Lab này."
        icon={<Icon name="chatbubble-ellipses-outline" size="lg" tone="muted" />}
      />
    );
  }
  return (
    <>
      {reviews.map((review) => (
        <LabReviewItemCard
          key={review.id}
          review={review}
          canReport={!isAuthorSelf(review.author.id, currentUserId)}
          onReport={onReport}
          onOpenAuthorProfile={onOpenAuthorProfile}
        />
      ))}
      {totalPages > 1 ? (
        <HStack justify="between" align="center" gap="sm">
          <Button
            testID="services.lab.reviews.prev-page"
            label="Trang trước"
            size="sm"
            variant="outline"
            disabled={page === 0}
            onPress={onPrevPage}
          />
          <Text variant="caption" tone="muted">
            Trang {page + 1}/{totalPages}
          </Text>
          <Button
            testID="services.lab.reviews.next-page"
            label="Trang sau"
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
