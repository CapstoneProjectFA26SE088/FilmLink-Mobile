import { useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { View } from 'react-native';
import {
  filmLinkApi,
  filmLinkQueryKeys,
  type LabReviewResponse,
  type LabReviewSummaryResponse,
} from '@/shared/api';
import { authStore, type ReportableContentType } from '@/shared/domain';
import { formatDateTimeVn, formatDateVn, useStore } from '@/shared/lib';
import { useTheme } from '@/shared/theme';
import {
  Alert,
  Badge,
  Button,
  Card,
  EmptyState,
  FilterChipGroup,
  type FilterChipOption,
  HStack,
  Icon,
  MediaImage,
  PhotoGallery,
  ReportContentModal,
  Text,
  VStack,
} from '@/shared/ui';
import { mapServiceApiError } from '../model/services';

function resolveReviewerInitials(displayName: string): string {
  const parts = displayName.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) {
    return 'FL';
  }
  if (parts.length === 1) {
    return parts[0]?.slice(0, 2).toUpperCase() ?? 'FL';
  }
  return `${parts[0]?.[0] ?? ''}${parts[parts.length - 1]?.[0] ?? ''}`.toUpperCase();
}

type RatingFilterValue = 'all' | '5' | '4' | '3' | '2' | '1';

const RATING_FILTER_OPTIONS: readonly FilterChipOption<RatingFilterValue>[] = [
  { value: 'all', label: 'Tất cả' },
  { value: '5', label: '5★' },
  { value: '4', label: '4★' },
  { value: '3', label: '3★' },
  { value: '2', label: '2★' },
  { value: '1', label: '1★' },
];

const STAR_DISTRIBUTION_ORDER = ['5', '4', '3', '2', '1'] as const;

function parseRatingFilter(value: RatingFilterValue): number | undefined {
  if (value === 'all') {
    return undefined;
  }
  return Number.parseInt(value, 10);
}

function LabReviewsSummaryCard({ summary }: { readonly summary: LabReviewSummaryResponse }) {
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
}: {
  readonly review: LabReviewResponse;
  readonly canReport: boolean;
  readonly onReport: (review: LabReviewResponse) => void;
}) {
  const { palette } = useTheme();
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

        {canReport ? (
          <HStack justify="end">
            <Button
              testID={`services.lab.reviews.report.${review.id}`}
              label="Báo cáo vi phạm"
              size="sm"
              variant="ghost"
              icon={<Icon name="flag-outline" size="xs" tone="muted" />}
              onPress={() => onReport(review)}
            />
          </HStack>
        ) : null}
      </VStack>
    </Card>
  );
}

export type LabReviewsPanelProps = {
  readonly labId: number;
  readonly visible: boolean;
};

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

function LabReviewsListContent({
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

export function LabReviewsPanel({ labId, visible }: LabReviewsPanelProps) {
  const currentUserId = useStore(authStore, (state) => state.user?.id ?? null);
  const [ratingFilter, setRatingFilter] = useState<RatingFilterValue>('all');
  const [page, setPage] = useState(0);
  const [reportTarget, setReportTarget] = useState<{
    readonly targetType: ReportableContentType;
    readonly targetId: number;
    readonly summary: string;
  } | null>(null);

  const selectedRating = parseRatingFilter(ratingFilter);

  const summaryQuery = useQuery({
    queryKey: filmLinkQueryKeys.reviews.publicLabSummary(labId),
    queryFn: () => filmLinkApi.fetchPublicLabReviewSummary(labId),
    enabled: visible && labId > 0,
  });

  const reviewsQuery = useQuery({
    queryKey: filmLinkQueryKeys.reviews.publicLabList(labId, {
      rating: selectedRating,
      page,
      size: 10,
    }),
    queryFn: () =>
      filmLinkApi.fetchPublicLabReviews(labId, {
        rating: selectedRating,
        page,
        size: 10,
      }),
    enabled: visible && labId > 0,
  });

  const reviews = reviewsQuery.data?.content ?? [];
  const totalPages = reviewsQuery.data?.totalPages ?? 0;
  const activeError = summaryQuery.error ?? reviewsQuery.error;

  return (
    <VStack testID="services.lab.reviews.section" gap="sm">
      <Text variant="heading">Đánh giá từ khách hàng</Text>

      {summaryQuery.isLoading && !summaryQuery.data ? (
        <Card testID="services.lab.reviews.loading" tone="muted" className="p-3">
          <Text variant="caption" tone="muted">
            Đang tải tổng hợp đánh giá Phòng Lab...
          </Text>
        </Card>
      ) : null}

      {activeError ? (
        <VStack gap="xs">
          <Alert
            testID="services.lab.reviews.error"
            tone="danger"
            message={mapServiceApiError(activeError)}
          />
          <Button
            testID="services.lab.reviews.retry"
            label="Thử lại"
            size="sm"
            variant="outline"
            onPress={() => {
              void summaryQuery.refetch();
              void reviewsQuery.refetch();
            }}
          />
        </VStack>
      ) : null}

      {summaryQuery.data ? <LabReviewsSummaryCard summary={summaryQuery.data} /> : null}

      <FilterChipGroup
        testIDPrefix="services.lab.reviews.filter"
        options={RATING_FILTER_OPTIONS}
        value={ratingFilter}
        scrollable
        onChange={(nextValue) => {
          setRatingFilter(nextValue);
          setPage(0);
        }}
      />

      <LabReviewsListContent
        reviews={reviews}
        isLoading={reviewsQuery.isLoading && !reviewsQuery.data}
        hasError={Boolean(activeError)}
        page={page}
        totalPages={totalPages}
        hasNext={Boolean(reviewsQuery.data?.hasNext)}
        currentUserId={currentUserId}
        onPrevPage={() => setPage((prev) => Math.max(0, prev - 1))}
        onNextPage={() => setPage((prev) => prev + 1)}
        onReport={(target) =>
          setReportTarget({
            targetType: 'LAB_REVIEW',
            targetId: target.id,
            summary: `${target.author.displayName}: "${target.content}"`,
          })
        }
      />

      <ReportContentModal
        visible={reportTarget !== null}
        targetType={reportTarget?.targetType ?? null}
        targetId={reportTarget?.targetId ?? null}
        targetSummary={reportTarget?.summary ?? null}
        onClose={() => setReportTarget(null)}
      />
    </VStack>
  );
}
