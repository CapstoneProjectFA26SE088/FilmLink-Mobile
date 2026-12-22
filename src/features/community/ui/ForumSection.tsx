import { useQuery } from '@tanstack/react-query';
import { router } from 'expo-router';
import { useState } from 'react';
import { type ForumThreadSummaryResponse, filmLinkApi, filmLinkQueryKeys } from '@/shared/api';
import { authStore } from '@/shared/domain';
import { formatDateVn, useStore } from '@/shared/lib';
import {
  Alert,
  Badge,
  Button,
  Card,
  EmptyState,
  FilterChipGroup,
  HStack,
  Input,
  Text,
  VStack,
} from '@/shared/ui';
import { getPostStatusMeta } from '../model/community';
import {
  FORUM_TOPIC_FILTER_OPTIONS,
  type ForumScopeFilter,
  type ForumTopicFilter,
  getForumTopicLabel,
  mapForumApiError,
} from '../model/forum';
import { ForumThreadComposerModal } from './ForumThreadComposerModal';
import { ForumThreadDetailModal } from './ForumThreadDetailModal';

const FORUM_PAGE_SIZE = 10;

function ForumThreadCard({
  thread,
  onOpen,
}: {
  readonly thread: ForumThreadSummaryResponse;
  readonly onOpen: (threadId: number) => void;
}) {
  const statusMeta = thread.status ? getPostStatusMeta(thread.status) : null;
  return (
    <Card testID={`community.forum.card.${thread.id}`}>
      <VStack gap="xs">
        <HStack justify="between" align="center" gap="xs" className="flex-wrap">
          <Badge label={getForumTopicLabel(thread.topic)} tone="brand" />
          <HStack gap="xs" align="center" className="flex-wrap">
            {statusMeta ? <Badge label={statusMeta.label} tone={statusMeta.tone} /> : null}
            {thread.locked ? <Badge label="Đã khóa" tone="warning" /> : null}
            {thread.hasAcceptedAnswer ? <Badge label="Đã giải đáp" tone="success" /> : null}
          </HStack>
        </HStack>
        <Text variant="heading" numberOfLines={2}>
          {thread.title}
        </Text>
        <Text variant="secondary" tone="secondary" numberOfLines={2}>
          {thread.excerpt}
        </Text>
        <HStack justify="between" align="center" gap="xs" className="flex-wrap">
          <Text variant="caption" tone="muted" className="min-w-0 shrink">
            {`${thread.author.displayName} · ${thread.answerCount} trả lời · ${formatDateVn(thread.createdAt)}`}
          </Text>
          <Button
            testID={`community.forum.open.${thread.id}`}
            label="Xem chi tiết"
            size="sm"
            variant="outline"
            onPress={() => onOpen(thread.id)}
          />
        </HStack>
      </VStack>
    </Card>
  );
}

function ForumFiltersPanel({
  searchQuery,
  topicFilter,
  unansweredOnly,
  onChangeSearch,
  onChangeTopic,
  onToggleUnanswered,
  onResetPage,
}: {
  readonly searchQuery: string;
  readonly topicFilter: ForumTopicFilter;
  readonly unansweredOnly: boolean;
  readonly onChangeSearch: (next: string) => void;
  readonly onChangeTopic: (next: ForumTopicFilter) => void;
  readonly onToggleUnanswered: () => void;
  readonly onResetPage: () => void;
}) {
  return (
    <VStack gap="xs">
      <Input
        testID="community.forum.search"
        label="Tìm kiếm câu hỏi"
        placeholder="Nhập tối thiểu 2 ký tự..."
        value={searchQuery}
        onChangeText={(next) => {
          onChangeSearch(next);
          onResetPage();
        }}
      />
      <FilterChipGroup
        testIDPrefix="community.forum.topic"
        options={FORUM_TOPIC_FILTER_OPTIONS}
        value={topicFilter}
        onChange={(next) => {
          onChangeTopic(next);
          onResetPage();
        }}
        scrollable
      />
      <Button
        testID="community.forum.unanswered-toggle"
        label={unansweredOnly ? 'Đang lọc: Chưa trả lời' : 'Chỉ xem câu chưa trả lời'}
        size="sm"
        variant={unansweredOnly ? 'secondary' : 'outline'}
        onPress={() => {
          onToggleUnanswered();
          onResetPage();
        }}
      />
    </VStack>
  );
}

function ForumListState({
  isLoading,
  isError,
  error,
  threads,
  onRetry,
  onOpen,
}: {
  readonly isLoading: boolean;
  readonly isError: boolean;
  readonly error: unknown;
  readonly threads: readonly ForumThreadSummaryResponse[];
  readonly onRetry: () => void;
  readonly onOpen: (threadId: number) => void;
}) {
  if (isLoading) {
    return (
      <Card testID="community.forum.loading" tone="muted">
        <Text variant="secondary" tone="muted">
          Đang tải danh sách hỏi đáp...
        </Text>
      </Card>
    );
  }
  if (isError) {
    return (
      <VStack gap="xs">
        <Alert testID="community.forum.error" tone="danger" message={mapForumApiError(error)} />
        <Button
          testID="community.forum.retry"
          label="Thử lại"
          size="sm"
          variant="outline"
          onPress={onRetry}
        />
      </VStack>
    );
  }
  if (threads.length === 0) {
    return (
      <EmptyState
        testID="community.forum.empty"
        title="Chưa có câu hỏi phù hợp"
        description="Thử đổi bộ lọc chủ đề hoặc đặt câu hỏi đầu tiên cho cộng đồng FilmLink."
      />
    );
  }
  return (
    <>
      {threads.map((thread) => (
        <ForumThreadCard key={thread.id} thread={thread} onOpen={onOpen} />
      ))}
    </>
  );
}

export function ForumSection({
  scope,
  topicFilter,
  unansweredOnly,
  searchQuery,
  page,
  onChangeScope,
  onChangeTopic,
  onToggleUnanswered,
  onChangeSearch,
  onChangePage,
}: {
  readonly scope: ForumScopeFilter;
  readonly topicFilter: ForumTopicFilter;
  readonly unansweredOnly: boolean;
  readonly searchQuery: string;
  readonly page: number;
  readonly onChangeScope: (next: ForumScopeFilter) => void;
  readonly onChangeTopic: (next: ForumTopicFilter) => void;
  readonly onToggleUnanswered: () => void;
  readonly onChangeSearch: (next: string) => void;
  readonly onChangePage: (next: number) => void;
}) {
  const isAuthenticated = useStore(authStore, (state) => state.isAuthenticated);
  const [selectedThreadId, setSelectedThreadId] = useState<number | null>(null);
  const [composerOpen, setComposerOpen] = useState(false);

  const trimmedQ = searchQuery.trim();
  const isMine = scope === 'mine' && isAuthenticated;
  const publicParams = {
    ...(topicFilter !== 'all' ? { topic: topicFilter } : {}),
    ...(unansweredOnly ? { unansweredOnly: true } : {}),
    ...(trimmedQ.length >= 2 ? { q: trimmedQ } : {}),
    page,
    size: FORUM_PAGE_SIZE,
  };

  const publicQuery = useQuery({
    queryKey: filmLinkQueryKeys.community.forumThreads(publicParams),
    queryFn: () => filmLinkApi.fetchPublicForumThreads(publicParams),
    enabled: !isMine,
  });

  const mineQuery = useQuery({
    queryKey: filmLinkQueryKeys.community.myForumThreads({ page, size: FORUM_PAGE_SIZE }),
    queryFn: () => filmLinkApi.fetchMyForumThreads({ page, size: FORUM_PAGE_SIZE }),
    enabled: isMine,
  });

  const activeQuery = isMine ? mineQuery : publicQuery;
  const totalPages = activeQuery.data?.totalPages ?? 0;

  return (
    <VStack testID="community.forum.section" gap="sm">
      <HStack justify="between" align="center" gap="xs" className="flex-wrap">
        <FilterChipGroup
          testIDPrefix="community.forum.scope"
          options={
            isAuthenticated
              ? [
                  { value: 'public' as const, label: 'Tất cả' },
                  { value: 'mine' as const, label: 'Của tôi' },
                ]
              : [{ value: 'public' as const, label: 'Tất cả' }]
          }
          value={isMine ? 'mine' : 'public'}
          onChange={(next) => {
            onChangeScope(next);
            onChangePage(0);
          }}
        />
        <Button
          testID="community.forum.create"
          label="Đặt câu hỏi"
          size="sm"
          variant="primary"
          onPress={() => {
            if (!isAuthenticated) {
              router.push('/(auth)/login');
              return;
            }
            setComposerOpen(true);
          }}
        />
      </HStack>

      {!isMine ? (
        <ForumFiltersPanel
          searchQuery={searchQuery}
          topicFilter={topicFilter}
          unansweredOnly={unansweredOnly}
          onChangeSearch={onChangeSearch}
          onChangeTopic={onChangeTopic}
          onToggleUnanswered={onToggleUnanswered}
          onResetPage={() => onChangePage(0)}
        />
      ) : null}

      <ForumListState
        isLoading={activeQuery.isLoading}
        isError={activeQuery.isError}
        error={activeQuery.error}
        threads={activeQuery.data?.content ?? []}
        onRetry={() => void activeQuery.refetch()}
        onOpen={setSelectedThreadId}
      />

      {totalPages > 1 ? (
        <HStack justify="between" align="center" gap="sm">
          <Button
            testID="community.forum.prev"
            label="Trang trước"
            size="sm"
            variant="outline"
            disabled={page === 0}
            onPress={() => onChangePage(Math.max(0, page - 1))}
          />
          <Text variant="caption" tone="muted">
            {`Trang ${page + 1}/${totalPages}`}
          </Text>
          <Button
            testID="community.forum.next"
            label="Trang sau"
            size="sm"
            variant="outline"
            disabled={!activeQuery.data?.hasNext}
            onPress={() => onChangePage(page + 1)}
          />
        </HStack>
      ) : null}

      <ForumThreadComposerModal
        visible={composerOpen}
        onSaved={(created) => {
          setComposerOpen(false);
          setSelectedThreadId(created.id);
        }}
        onClose={() => setComposerOpen(false)}
      />

      <ForumThreadDetailModal
        visible={selectedThreadId !== null}
        threadId={selectedThreadId}
        onClose={() => setSelectedThreadId(null)}
      />
    </VStack>
  );
}
