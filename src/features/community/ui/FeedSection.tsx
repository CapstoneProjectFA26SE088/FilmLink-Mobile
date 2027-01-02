import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { router } from 'expo-router';
import { useState } from 'react';
import {
  type FeedPostResponse,
  filmLinkApi,
  filmLinkQueryKeys,
  SIGNED_URL_STALE_TIME_MS,
} from '@/shared/api';
import {
  authStore,
  consumePendingFeedComposerSeed,
  type FeedComposerSeed,
  type ReportableContentType,
} from '@/shared/domain';
import { useOnSignal } from '@/shared/hooks';
import { removeDraftMediaFile, useStore } from '@/shared/lib';
import {
  Alert,
  Button,
  EmptyState,
  FilterChipGroup,
  HStack,
  Icon,
  SkeletonListPlaceholder,
  Text,
  VStack,
} from '@/shared/ui';
import { ReportContentModal } from '@/shared/widgets';
import {
  FEED_FILTER_OPTIONS,
  type FeedFilterValue,
  GUEST_FEED_FILTER_OPTIONS,
  mapCommunityApiError,
} from '../model/community';
import { useFeedLikeController } from '../queries/useFeedLikeController';
import { FeedPostCard } from './FeedPostCard';
import { FeedPostComposerModal } from './FeedPostComposerModal';
import { FeedPostDetailModal } from './FeedPostDetailModal';

const FEED_PAGE_SIZE = 10;

type ReportTarget = {
  readonly targetType: ReportableContentType;
  readonly targetId: number;
  readonly summary: string;
};

function FeedListBody({
  posts,
  isLoading,
  hasError,
  isMineMode,
  isAuthenticated,
  page,
  totalPages,
  hasNext,
  pendingLikeId,
  pendingDeleteId,
  onOpenCreate,
  onToggleLike,
  onOpenComments,
  onEdit,
  onDelete,
  onReport,
  onPrevPage,
  onNextPage,
}: {
  readonly posts: readonly FeedPostResponse[];
  readonly isLoading: boolean;
  readonly hasError: boolean;
  readonly isMineMode: boolean;
  readonly isAuthenticated: boolean;
  readonly page: number;
  readonly totalPages: number;
  readonly hasNext: boolean;
  readonly pendingLikeId: number | null;
  readonly pendingDeleteId: number | null;
  readonly onOpenCreate: () => void;
  readonly onToggleLike: (post: FeedPostResponse) => void;
  readonly onOpenComments: (post: FeedPostResponse) => void;
  readonly onEdit: (post: FeedPostResponse) => void;
  readonly onDelete: (post: FeedPostResponse) => void;
  readonly onReport: (post: FeedPostResponse) => void;
  readonly onPrevPage: () => void;
  readonly onNextPage: () => void;
}) {
  if (isLoading) {
    return <SkeletonListPlaceholder testID="community.feed.loading" variant="feed" count={2} />;
  }
  if (!hasError && posts.length === 0) {
    return (
      <EmptyState
        testID="community.feed.empty"
        title={isMineMode ? 'Bạn chưa có bài đăng nào' : 'Chưa có bài viết phù hợp'}
        description={
          isMineMode
            ? 'Chia sẻ cuộn film đầu tiên của bạn với cộng đồng FilmLink.'
            : 'Thử chuyển bộ lọc hoặc đăng tải những khung hình analog mới nhất.'
        }
        actionLabel={isAuthenticated ? 'Đăng ảnh mới' : undefined}
        onAction={isAuthenticated ? onOpenCreate : undefined}
      />
    );
  }
  return (
    <VStack gap="md">
      {posts.map((post) => (
        <FeedPostCard
          key={post.id}
          post={post}
          showStatus={isMineMode}
          isLikePending={pendingLikeId === post.id}
          isDeletePending={pendingDeleteId === post.id}
          onToggleLike={onToggleLike}
          onOpenComments={onOpenComments}
          onEdit={onEdit}
          onDelete={onDelete}
          onReport={onReport}
        />
      ))}

      {totalPages > 1 ? (
        <HStack justify="between" align="center" gap="sm">
          <Button
            testID="community.feed.prev-page"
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
            testID="community.feed.next-page"
            label="Trang sau"
            size="sm"
            variant="outline"
            disabled={!hasNext}
            onPress={onNextPage}
          />
        </HStack>
      ) : null}
    </VStack>
  );
}

function resolveFeedQueryMode(filter: FeedFilterValue, isAuthenticated: boolean) {
  const activeFilter: FeedFilterValue = !isAuthenticated && filter === 'mine' ? 'all' : filter;
  const isMineMode = activeFilter === 'mine' && isAuthenticated;
  const typeParam = activeFilter === 'LAB' || activeFilter === 'USER' ? activeFilter : undefined;
  return { activeFilter, isMineMode, typeParam };
}

function FeedErrorBanner({
  error,
  onRetry,
}: {
  readonly error: unknown;
  readonly onRetry: () => void;
}) {
  if (!error) {
    return null;
  }
  return (
    <VStack gap="xs">
      <Alert testID="community.feed.error" tone="danger" message={mapCommunityApiError(error)} />
      <Button
        testID="community.feed.retry"
        label="Thử lại"
        size="sm"
        variant="outline"
        onPress={onRetry}
      />
    </VStack>
  );
}

export function FeedSection({ composeSignal = null }: { readonly composeSignal?: string | null }) {
  const queryClient = useQueryClient();
  const isAuthenticated = useStore(authStore, (state) => state.isAuthenticated);

  const [filter, setFilter] = useState<FeedFilterValue>('all');
  const [page, setPage] = useState(0);
  const [actionError, setActionError] = useState<string | null>(null);
  const [composerState, setComposerState] = useState<{
    readonly visible: boolean;
    readonly editingPost: FeedPostResponse | null;
    readonly initialSeed: FeedComposerSeed | null;
  }>({ visible: false, editingPost: null, initialSeed: null });
  const [detailTarget, setDetailTarget] = useState<FeedPostResponse | null>(null);
  const [reportTarget, setReportTarget] = useState<ReportTarget | null>(null);

  useOnSignal(composeSignal, () => {
    const seed = consumePendingFeedComposerSeed();
    if (!seed) {
      return;
    }
    if (!isAuthenticated) {
      removeDraftMediaFile(seed.asset.uri);
      router.push('/(auth)/login');
      return;
    }
    setComposerState({ visible: true, editingPost: null, initialSeed: seed });
  });

  const { activeFilter, isMineMode, typeParam } = resolveFeedQueryMode(filter, isAuthenticated);

  const publicFeedQuery = useQuery({
    queryKey: filmLinkQueryKeys.community.feedList({
      type: typeParam,
      page,
      size: FEED_PAGE_SIZE,
    }),
    queryFn: () =>
      filmLinkApi.fetchPublicFeedPosts({
        type: typeParam,
        page,
        size: FEED_PAGE_SIZE,
      }),
    enabled: !isMineMode,
    staleTime: SIGNED_URL_STALE_TIME_MS,
  });

  const myFeedQuery = useQuery({
    queryKey: filmLinkQueryKeys.community.myFeed({ page, size: FEED_PAGE_SIZE }),
    queryFn: () => filmLinkApi.fetchMyFeedPosts({ page, size: FEED_PAGE_SIZE }),
    enabled: isMineMode,
    staleTime: SIGNED_URL_STALE_TIME_MS,
  });

  const activeQuery = isMineMode ? myFeedQuery : publicFeedQuery;

  const { toggleLike } = useFeedLikeController({ onError: setActionError });

  const deleteMutation = useMutation({
    mutationFn: (postId: number) => filmLinkApi.deleteFeedPost(postId),
    onSuccess: async () => {
      setActionError(null);
      await queryClient.invalidateQueries({ queryKey: filmLinkQueryKeys.community.all });
    },
    onError: (error) => setActionError(mapCommunityApiError(error)),
  });

  const handleToggleLike = (post: FeedPostResponse) => {
    if (!isAuthenticated) {
      setActionError('Vui lòng đăng nhập tài khoản FilmLink để thả tim bài viết.');
      return;
    }
    toggleLike(post);
  };

  const handleOpenCreate = () => {
    if (!isAuthenticated) {
      router.push('/(auth)/login');
      return;
    }
    setComposerState({ visible: true, editingPost: null, initialSeed: null });
  };

  return (
    <VStack testID="community.feed.section" gap="md">
      <HStack justify="between" align="center" gap="sm">
        <Text variant="heading" className="min-w-0 flex-1">
          Bảng tin ảnh film
        </Text>
        <Button
          testID="community.feed.create"
          label={isAuthenticated ? 'Đăng ảnh' : 'Đăng nhập để đăng'}
          size="sm"
          variant="primary"
          icon={<Icon name="add-circle-outline" size="xs" tone="inverse" />}
          onPress={handleOpenCreate}
        />
      </HStack>

      <FilterChipGroup
        testIDPrefix="community.feed.filter"
        options={isAuthenticated ? FEED_FILTER_OPTIONS : GUEST_FEED_FILTER_OPTIONS}
        value={activeFilter}
        scrollable
        onChange={(nextFilter) => {
          setFilter(nextFilter);
          setPage(0);
          setActionError(null);
        }}
      />

      {actionError ? (
        <Alert testID="community.feed.action-error" tone="danger" message={actionError} />
      ) : null}

      <FeedErrorBanner error={activeQuery.error} onRetry={() => void activeQuery.refetch()} />

      <FeedListBody
        posts={activeQuery.data?.content ?? []}
        isLoading={activeQuery.isLoading && !activeQuery.data}
        hasError={Boolean(activeQuery.error)}
        isMineMode={isMineMode}
        isAuthenticated={isAuthenticated}
        page={page}
        totalPages={activeQuery.data?.totalPages ?? 0}
        hasNext={Boolean(activeQuery.data?.hasNext)}
        pendingLikeId={null}
        pendingDeleteId={deleteMutation.isPending ? (deleteMutation.variables ?? null) : null}
        onOpenCreate={handleOpenCreate}
        onToggleLike={handleToggleLike}
        onOpenComments={setDetailTarget}
        onEdit={(target) =>
          setComposerState({ visible: true, editingPost: target, initialSeed: null })
        }
        onDelete={(target) => deleteMutation.mutate(target.id)}
        onReport={(target) =>
          setReportTarget({
            targetType: 'PHOTO_FEED_POST',
            targetId: target.id,
            summary: target.caption ?? `Bài đăng của ${target.author.displayName}`,
          })
        }
        onPrevPage={() => setPage((prev) => Math.max(0, prev - 1))}
        onNextPage={() => setPage((prev) => prev + 1)}
      />

      {composerState.visible ? (
        <FeedPostComposerModal
          visible
          editingPost={composerState.editingPost}
          initialSeed={composerState.initialSeed}
          onClose={() => setComposerState({ visible: false, editingPost: null, initialSeed: null })}
        />
      ) : null}

      {detailTarget !== null ? (
        <FeedPostDetailModal
          visible
          postId={detailTarget.id}
          initialPost={detailTarget}
          onClose={() => setDetailTarget(null)}
        />
      ) : null}

      {reportTarget !== null ? (
        <ReportContentModal
          visible
          targetType={reportTarget.targetType}
          targetId={reportTarget.targetId}
          targetSummary={reportTarget.summary}
          onClose={() => setReportTarget(null)}
        />
      ) : null}
    </VStack>
  );
}
