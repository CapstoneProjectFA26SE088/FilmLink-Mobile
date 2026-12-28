import { useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { type ExpertArticleResponse, filmLinkApi, filmLinkQueryKeys } from '@/shared/api';
import { useDebouncedValue } from '@/shared/hooks';
import { formatDateVn } from '@/shared/lib';
import {
  Alert,
  Badge,
  Button,
  Card,
  EmptyState,
  FilterChipGroup,
  HStack,
  Icon,
  Input,
  Text,
  VStack,
} from '@/shared/ui';
import {
  getPublicArticleCategoryLabel,
  getPublicArticleKbBadgeMeta,
  mapCommunityApiError,
  PUBLIC_ARTICLE_CATEGORY_FILTER_OPTIONS,
  type PublicArticleCategoryFilter,
} from '../model/community';
import { ArticleReaderModal } from './ArticleReaderModal';

const ARTICLES_PAGE_SIZE = 10;

export function PublicArticlesSection() {
  const [category, setCategory] = useState<PublicArticleCategoryFilter>('all');
  const [searchText, setSearchText] = useState('');
  const [page, setPage] = useState(0);
  const [selectedArticle, setSelectedArticle] = useState<ExpertArticleResponse | null>(null);

  const debouncedQuery = useDebouncedValue(searchText.trim(), 300);
  const categoryParam = category === 'all' ? undefined : category;
  const queryParams = {
    category: categoryParam,
    q: debouncedQuery.length > 0 ? debouncedQuery : undefined,
    page,
    size: ARTICLES_PAGE_SIZE,
  };

  const articlesQuery = useQuery({
    queryKey: filmLinkQueryKeys.community.articlesList(queryParams),
    queryFn: () => filmLinkApi.fetchPublicExpertArticles(queryParams),
  });

  const articles = articlesQuery.data?.content ?? [];
  const totalPages = articlesQuery.data?.totalPages ?? 0;

  return (
    <VStack testID="community.articles.section" gap="md">
      <Input
        testID="community.articles.search"
        label="Tìm kiếm cẩm nang"
        placeholder="Tìm theo dòng film, kỹ thuật C-41, máy ảnh..."
        value={searchText}
        onChangeText={(text) => {
          setSearchText(text);
          setPage(0);
        }}
      />

      <FilterChipGroup
        testIDPrefix="community.articles.category"
        options={PUBLIC_ARTICLE_CATEGORY_FILTER_OPTIONS}
        value={category}
        scrollable
        onChange={(nextCategory) => {
          setCategory(nextCategory);
          setPage(0);
        }}
      />

      {articlesQuery.error ? (
        <VStack gap="xs">
          <Alert
            testID="community.articles.error"
            tone="danger"
            message={mapCommunityApiError(articlesQuery.error)}
          />
          <Button
            testID="community.articles.retry"
            label="Thử lại"
            size="sm"
            variant="outline"
            onPress={() => void articlesQuery.refetch()}
          />
        </VStack>
      ) : null}

      {articlesQuery.isLoading && !articlesQuery.data ? (
        <Card testID="community.articles.loading" tone="muted">
          <Text variant="secondary" tone="muted">
            Đang tải thư viện bài viết chuyên gia...
          </Text>
        </Card>
      ) : !articlesQuery.error && articles.length === 0 ? (
        <EmptyState
          testID="community.articles.empty"
          title="Không tìm thấy bài viết phù hợp"
          description="Thử từ khóa khác hoặc chọn tất cả danh mục để khám phá thêm kiến thức analog."
          icon={<Icon name="book-outline" size="lg" tone="muted" />}
        />
      ) : (
        <VStack gap="sm">
          {articles.map((article) => {
            const kbBadge = getPublicArticleKbBadgeMeta(article.kbStatus);
            return (
              <Card
                key={article.id}
                testID={`community.articles.card.${article.id}`}
                tone="default"
              >
                <VStack gap="xs">
                  <HStack gap="xs" align="center" className="flex-wrap">
                    <Badge label={getPublicArticleCategoryLabel(article.category)} tone="brand" />
                    {kbBadge ? <Badge label={kbBadge.label} tone={kbBadge.tone} /> : null}
                  </HStack>

                  <Text variant="heading">{article.title}</Text>
                  <Text variant="secondary" tone="secondary" numberOfLines={3}>
                    {article.excerpt}
                  </Text>

                  <HStack justify="between" align="center" gap="sm" className="pt-1">
                    <VStack gap="none" className="min-w-0 flex-1">
                      <Text variant="caption" tone="muted" numberOfLines={1}>
                        {article.author.displayName}
                      </Text>
                      <Text variant="caption" tone="muted">
                        {formatDateVn(article.createdAt)}
                      </Text>
                    </VStack>
                    <Button
                      testID={`community.articles.read.${article.id}`}
                      label="Đọc bài"
                      size="sm"
                      variant="outline"
                      onPress={() => setSelectedArticle(article)}
                    />
                  </HStack>
                </VStack>
              </Card>
            );
          })}

          {totalPages > 1 ? (
            <HStack justify="between" align="center" gap="sm">
              <Button
                testID="community.articles.prev-page"
                label="Trang trước"
                size="sm"
                variant="outline"
                disabled={page === 0}
                onPress={() => setPage((prev) => Math.max(0, prev - 1))}
              />
              <Text variant="caption" tone="muted">
                Trang {page + 1}/{totalPages}
              </Text>
              <Button
                testID="community.articles.next-page"
                label="Trang sau"
                size="sm"
                variant="outline"
                disabled={!articlesQuery.data?.hasNext}
                onPress={() => setPage((prev) => prev + 1)}
              />
            </HStack>
          ) : null}
        </VStack>
      )}

      <ArticleReaderModal
        visible={selectedArticle !== null}
        articleId={selectedArticle?.id ?? null}
        initialArticle={selectedArticle}
        onClose={() => setSelectedArticle(null)}
      />
    </VStack>
  );
}
