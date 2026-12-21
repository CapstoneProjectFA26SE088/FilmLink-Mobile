import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { router } from 'expo-router';
import { useState } from 'react';
import { type FeedPostResponse, filmLinkApi, filmLinkQueryKeys } from '@/shared/api';
import { authStore, type ReportableContentType } from '@/shared/domain';
import { useStore } from '@/shared/lib';
import {
  Alert,
  Button,
  Card,
  EmptyState,
  FilterChipGroup,
  HStack,
  Icon,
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
    return (
      <Card testID="community.feed.loading" tone="muted">
        <Text variant="secondary" tone="muted">
          Đang tải bảng tin ảnh cộng đồng...
        </Text>
      </Card>
    );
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

export function FeedSection() {
  const queryClient = useQueryClient();
  const isAuthenticated = useStore(authStore, (state) => state.isAuthenticated);

  const [filter, setFilter] = useState<FeedFilterValue>('all');
  const [page, setPage] = useState(0);
  const [actionError, setActionError] = useState<string | null>(null);
  const [composerState, setComposerState] = useState<{
    readonly visible: boolean;
    readonly editingPost: FeedPostResponse | null;
  }>({ visible: false, editingPost: null });
  const [detailTarget, setDetailTarget] = useState<FeedPostResponse | null>(null);
  const [reportTarget, setReportTarget] = useState<ReportTarget | null>(null);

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
  });

  const myFeedQuery = useQuery({
    queryKey: filmLinkQueryKeys.community.myFeed({ page, size: FEED_PAGE_SIZE }),
    queryFn: () => filmLinkApi.fetchMyFeedPosts({ page, size: FEED_PAGE_SIZE }),
    enabled: isMineMode,
  });

  const activeQuery = isMineMode ? myFeedQuery : publicFeedQuery;

  const likeMutation = useMutation({
    mutationFn: (post: FeedPostResponse) =>
      post.likedByMe ? filmLinkApi.unlikeFeedPost(post.id) : filmLinkApi.likeFeedPost(post.id),
    onSuccess: async () => {
      setActionError(null);
      await queryClient.invalidateQueries({ queryKey: filmLinkQueryKeys.community.all });
    },
    onError: (error) => setActionError(mapCommunityApiError(error)),
  });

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
    likeMutation.mutate(post);
  };

  const handleOpenCreate = () => {
    if (!isAuthenticated) {
      router.push('/(auth)/login');
      return;
    }
    setComposerState({ visible: true, editingPost: null });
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
        pendingLikeId={likeMutation.isPending ? (likeMutation.variables?.id ?? null) : null}
        pendingDeleteId={deleteMutation.isPending ? (deleteMutation.variables ?? null) : null}
        onOpenCreate={handleOpenCreate}
        onToggleLike={handleToggleLike}
        onOpenComments={setDetailTarget}
        onEdit={(target) => setComposerState({ visible: true, editingPost: target })}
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

      <FeedPostComposerModal
        visible={composerState.visible}
        editingPost={composerState.editingPost}
        onClose={() => setComposerState({ visible: false, editingPost: null })}
      />

      <FeedPostDetailModal
        visible={detailTarget !== null}
        postId={detailTarget?.id ?? null}
        initialPost={detailTarget}
        onClose={() => setDetailTarget(null)}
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
