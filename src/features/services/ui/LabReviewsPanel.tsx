import { type Href, router } from 'expo-router';
import { useState } from 'react';
import { authStore, type ReportableContentType } from '@/shared/domain';
import { useStore } from '@/shared/lib';
import { Alert, Button, Card, FilterChipGroup, Text, VStack } from '@/shared/ui';
import { ReportContentModal } from '@/shared/widgets';
import { mapServiceApiError } from '../model/services';
import { useLabReviewsQueries } from '../queries/useLabReviewsQueries';
import {
  LabReviewsListContent,
  LabReviewsSummaryCard,
  parseRatingFilter,
  RATING_FILTER_OPTIONS,
  type RatingFilterValue,
} from './LabReviewsCards';

export type LabReviewsPanelProps = {
  readonly labId: number;
  readonly visible: boolean;
  readonly onOpenAuthorProfile?: (accountId: number) => void;
};

export function LabReviewsPanel({ labId, visible, onOpenAuthorProfile }: LabReviewsPanelProps) {
  const currentUserId = useStore(authStore, (state) => state.user?.id ?? null);
  const [ratingFilter, setRatingFilter] = useState<RatingFilterValue>('all');
  const [page, setPage] = useState(0);
  const [reportTarget, setReportTarget] = useState<{
    readonly targetType: ReportableContentType;
    readonly targetId: number;
    readonly summary: string;
  } | null>(null);

  const selectedRating = parseRatingFilter(ratingFilter);
  const { summaryQuery, reviewsQuery } = useLabReviewsQueries({
    labId,
    rating: selectedRating,
    page,
    visible,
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
        onOpenAuthorProfile={(accountId) => {
          if (onOpenAuthorProfile) {
            onOpenAuthorProfile(accountId);
            return;
          }
          router.push({
            pathname: '/users/[accountId]' as string,
            params: { accountId: String(accountId) },
          } as Href);
        }}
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
