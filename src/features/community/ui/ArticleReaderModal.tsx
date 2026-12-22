import { useQuery } from '@tanstack/react-query';
import { type Href, router } from 'expo-router';
import { Modal, ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { type ExpertArticleResponse, filmLinkApi, filmLinkQueryKeys } from '@/shared/api';
import { authStore, Role } from '@/shared/domain';
import { formatDateVn, useStore } from '@/shared/lib';
import { useTheme } from '@/shared/theme';
import { Alert, Badge, Button, Card, HStack, IconButton, Text, VStack } from '@/shared/ui';
import {
  getPublicArticleCategoryLabel,
  getPublicArticleKbBadgeMeta,
  type MarkdownBlock,
  mapCommunityApiError,
  parseMarkdownBlocks,
} from '../model/community';

export type ArticleReaderModalProps = {
  readonly visible: boolean;
  readonly articleId: number | null;
  readonly initialArticle?: ExpertArticleResponse | null;
  readonly onClose: () => void;
};

function MarkdownBlockView({ block }: { readonly block: MarkdownBlock }) {
  const { palette } = useTheme();

  if (block.kind === 'heading') {
    return (
      <Text variant={block.level === 1 ? 'title' : 'heading'} className="pt-1">
        {block.text}
      </Text>
    );
  }

  if (block.kind === 'bullet') {
    return (
      <HStack align="start" gap="xs" className="pl-2">
        <Text variant="body" tone="brand">
          •
        </Text>
        <Text variant="body" className="min-w-0 flex-1">
          {block.text}
        </Text>
      </HStack>
    );
  }

  if (block.kind === 'quote') {
    return (
      <View
        className="rounded-lg border-l-4 px-3 py-2"
        style={{ backgroundColor: palette.surfaceMuted, borderColor: palette.brand }}
      >
        <Text variant="secondary" tone="secondary">
          {block.text}
        </Text>
      </View>
    );
  }

  if (block.kind === 'code') {
    return (
      <View
        className="rounded-lg border px-3 py-2"
        style={{ backgroundColor: palette.surfaceMuted, borderColor: palette.border }}
      >
        <Text variant="caption" tone="secondary">
          {block.text}
        </Text>
      </View>
    );
  }

  return <Text variant="body">{block.text}</Text>;
}

function ArticleReaderContent({
  article,
  canJumpToStudio,
  onOpenStudio,
  onOpenAuthorProfile,
}: {
  readonly article: ExpertArticleResponse;
  readonly canJumpToStudio: boolean;
  readonly onOpenStudio: () => void;
  readonly onOpenAuthorProfile: (accountId: number) => void;
}) {
  const kbBadge = getPublicArticleKbBadgeMeta(article.kbStatus);
  const blocks = article.content ? parseMarkdownBlocks(article.content) : [];
  const keyedBlocks = blocks.map((block, position) => ({
    key: `${block.kind}-${position + 1}-${block.text.slice(0, 24)}`,
    block,
  }));

  return (
    <Card tone="default">
      <VStack gap="sm">
        <HStack gap="xs" align="center" className="flex-wrap">
          <Badge label={getPublicArticleCategoryLabel(article.category)} tone="brand" />
          {kbBadge ? <Badge label={kbBadge.label} tone={kbBadge.tone} /> : null}
        </HStack>

        <Text variant="title">{article.title}</Text>
        <HStack align="center" justify="between" gap="xs" className="flex-wrap">
          <Text variant="caption" tone="muted" className="min-w-0 shrink">
            Tác giả: {article.author.displayName}
            {article.author.expert ? ' · Chuyên gia Nhiếp ảnh' : ''}
          </Text>
          {article.author.accountId ? (
            <Button
              testID="community.article-reader.author-profile"
              label="Xem hồ sơ"
              size="sm"
              variant="ghost"
              onPress={() => onOpenAuthorProfile(article.author.accountId ?? 0)}
            />
          ) : null}
        </HStack>

        {canJumpToStudio ? (
          <Button
            testID="community.article-reader.open-studio"
            label="Chỉnh sửa trong Expert Studio"
            size="sm"
            variant="outline"
            onPress={onOpenStudio}
          />
        ) : null}

        {keyedBlocks.length > 0 ? (
          <VStack gap="sm" className="pt-2">
            {keyedBlocks.map((entry) => (
              <MarkdownBlockView key={entry.key} block={entry.block} />
            ))}
          </VStack>
        ) : (
          <Text variant="body" tone="secondary">
            {article.excerpt}
          </Text>
        )}
      </VStack>
    </Card>
  );
}

function ArticleReaderBody({
  articleId,
  initialArticle,
  onClose,
}: Omit<ArticleReaderModalProps, 'visible'>) {
  const { palette } = useTheme();
  const insets = useSafeAreaInsets();
  const userRole = useStore(authStore, (state) => state.user?.role ?? Role.PHOTOGRAPHER);

  const safeId = articleId ?? 0;
  const articleQuery = useQuery({
    queryKey: filmLinkQueryKeys.community.articleDetail(safeId),
    queryFn: () => filmLinkApi.fetchPublicExpertArticleDetail(safeId),
    enabled: safeId > 0,
    initialData: initialArticle?.content ? initialArticle : undefined,
  });

  const article = articleQuery.data ?? initialArticle ?? null;
  const canJumpToStudio =
    Boolean(article?.editable) && (userRole === Role.PHOTOGRAPHY_EXPERT || userRole === Role.ADMIN);

  return (
    <View
      testID="community.article-reader.container"
      className="flex-1"
      style={{ backgroundColor: palette.background, paddingTop: insets.top }}
    >
      <View
        className="border-b px-4 py-3"
        style={{ borderColor: palette.border, backgroundColor: palette.surface }}
      >
        <HStack justify="between" align="center" gap="sm">
          <VStack gap="none" className="min-w-0 flex-1">
            <Text variant="heading" numberOfLines={1}>
              Cẩm nang Chuyên gia
            </Text>
            {article ? (
              <Text variant="caption" tone="muted" numberOfLines={1}>
                {getPublicArticleCategoryLabel(article.category)} ·{' '}
                {formatDateVn(article.createdAt)}
              </Text>
            ) : null}
          </VStack>
          <IconButton
            testID="community.article-reader.close"
            icon="close-outline"
            accessibilityLabel="Đóng bài viết"
            onPress={onClose}
          />
        </HStack>
      </View>

      <ScrollView
        className="flex-1 px-4 py-4"
        contentContainerStyle={{ paddingBottom: insets.bottom + 24 }}
      >
        <VStack gap="md" className="w-full max-w-lg self-center">
          {articleQuery.isLoading && !articleQuery.data ? (
            <Card testID="community.article-reader.loading" tone="muted">
              <Text variant="secondary" tone="muted">
                Đang tải nội dung bài viết...
              </Text>
            </Card>
          ) : null}

          {articleQuery.error ? (
            <Alert
              testID="community.article-reader.error"
              tone="danger"
              message={mapCommunityApiError(articleQuery.error)}
            />
          ) : null}

          {article && !articleQuery.error ? (
            <ArticleReaderContent
              article={article}
              canJumpToStudio={canJumpToStudio}
              onOpenStudio={() => {
                onClose();
                router.push('/(tabs)/expert');
              }}
              onOpenAuthorProfile={(accountId) => {
                if (accountId > 0) {
                  onClose();
                  router.push({
                    pathname: '/users/[accountId]' as string,
                    params: { accountId: String(accountId) },
                  } as Href);
                }
              }}
            />
          ) : null}
        </VStack>
      </ScrollView>
    </View>
  );
}

export function ArticleReaderModal({
  visible,
  articleId,
  initialArticle,
  onClose,
}: ArticleReaderModalProps) {
  return (
    <Modal visible={visible} animationType="slide" onRequestClose={onClose}>
      {visible ? (
        <ArticleReaderBody
          articleId={articleId}
          initialArticle={initialArticle}
          onClose={onClose}
        />
      ) : null}
    </Modal>
  );
}
