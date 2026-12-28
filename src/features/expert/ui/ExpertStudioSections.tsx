import { useState } from 'react';
import { type ExpertArticleCategory, type ExpertArticleResponse, filmLinkApi } from '@/shared/api';
import { useRefreshOnFocus } from '@/shared/hooks';
import { Alert, type AlertTone, Button, Card, EmptyState, HStack, Text, VStack } from '@/shared/ui';
import { mapExpertArticleErrorMessage, validateExpertArticleForm } from '../model/expert';
import { useExpertArticlesQueries } from '../queries/useExpertArticlesQueries';
import {
  ExpertArticleCard,
  ExpertArticleEditorCard,
  type ExpertArticleEditorState,
} from './ExpertArticleCards';

function ExpertArticlesEmptyState({
  hasHiddenRemoved,
  onCreate,
}: {
  readonly hasHiddenRemoved: boolean;
  readonly onCreate: () => void;
}) {
  return (
    <EmptyState
      testID="expert.articles.empty"
      actionTestID="expert.articles.empty-create"
      title={
        hasHiddenRemoved ? 'Không có bài viết đang hiển thị' : 'Chưa có bài viết chuyên môn nào'
      }
      description={
        hasHiddenRemoved
          ? 'Tất cả bài viết trên trang này đang ở trạng thái Đã gỡ.'
          : 'Xuất bản bài viết kỹ thuật analog và gửi duyệt vào Knowledge Base cho cộng đồng FilmLink.'
      }
      actionLabel="Viết bài viết đầu tiên"
      onAction={onCreate}
    />
  );
}

function RemovedArticlesToggle({
  removedCount,
  showRemoved,
  onToggle,
}: {
  readonly removedCount: number;
  readonly showRemoved: boolean;
  readonly onToggle: () => void;
}) {
  if (removedCount === 0) {
    return null;
  }
  return (
    <HStack justify="end">
      <Button
        testID="expert.articles.toggle-removed"
        label={showRemoved ? 'Ẩn bài đã gỡ' : `Xem bài đã gỡ (${removedCount})`}
        variant="ghost"
        size="sm"
        onPress={onToggle}
      />
    </HStack>
  );
}

export function ExpertArticlesSection() {
  const [page, setPage] = useState(0);
  const [showRemoved, setShowRemoved] = useState(false);
  const [editor, setEditor] = useState<ExpertArticleEditorState | null>(null);
  const [title, setTitle] = useState('');
  const [category, setCategory] = useState<ExpertArticleCategory>('TUTORIAL');
  const [content, setContent] = useState('');
  const [titleError, setTitleError] = useState<string | null>(null);
  const [contentError, setContentError] = useState<string | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const [loadingArticleId, setLoadingArticleId] = useState<number | null>(null);
  const [submittingKbId, setSubmittingKbId] = useState<number | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<{
    readonly id: number;
    readonly title: string;
  } | null>(null);
  const [feedback, setFeedback] = useState<{
    readonly tone: AlertTone;
    readonly message: string;
  } | null>(null);

  const resetEditor = () => {
    setEditor(null);
    setTitle('');
    setCategory('TUTORIAL');
    setContent('');
    setTitleError(null);
    setContentError(null);
    setFormError(null);
  };

  const { articlesQuery, createMutation, updateMutation, kbMutation, deleteMutation } =
    useExpertArticlesQueries({
      page,
      onCreated: () => {
        resetEditor();
        setFeedback({ tone: 'success', message: 'Đã xuất bản bài viết mới.' });
      },
      onUpdated: () => {
        resetEditor();
        setFeedback({ tone: 'success', message: 'Đã cập nhật nội dung bài viết.' });
      },
      onKbMutate: (articleId) => setSubmittingKbId(articleId),
      onKbSettled: () => setSubmittingKbId(null),
      onKbSubmitted: () =>
        setFeedback({
          tone: 'success',
          message: 'Đã gửi bài viết vào hàng chờ duyệt Knowledge Base.',
        }),
      onDeleted: () => {
        setDeleteTarget(null);
        setFeedback({ tone: 'info', message: 'Đã gỡ bài viết khỏi danh sách hiển thị.' });
      },
      onFormError: setFormError,
      onErrorFeedback: (message) => setFeedback({ tone: 'danger', message }),
      onDeleteError: (message) => {
        setDeleteTarget(null);
        setFeedback({ tone: 'danger', message });
      },
    });

  useRefreshOnFocus(() => {
    void articlesQuery.refetch();
  });

  const handleOpenCreate = () => {
    setDeleteTarget(null);
    setFeedback(null);
    setTitle('');
    setCategory('TUTORIAL');
    setContent('');
    setTitleError(null);
    setContentError(null);
    setFormError(null);
    setEditor({ mode: 'create' });
  };

  const handleOpenEdit = async (article: ExpertArticleResponse) => {
    setDeleteTarget(null);
    setFeedback(null);
    setTitle(article.title);
    setCategory(article.category);
    setTitleError(null);
    setContentError(null);
    setFormError(null);

    if (article.content && article.content.trim().length > 0) {
      setContent(article.content);
      setEditor({ mode: 'edit', articleId: article.id, kbStatus: article.kbStatus });
      return;
    }

    setLoadingArticleId(article.id);
    try {
      const detail = await filmLinkApi.fetchPublicExpertArticleDetail(article.id);
      setContent(detail.content ?? '');
      setEditor({ mode: 'edit', articleId: article.id, kbStatus: article.kbStatus });
    } catch (err) {
      setContent('');
      setFormError(mapExpertArticleErrorMessage(err));
      setEditor({ mode: 'edit', articleId: article.id, kbStatus: article.kbStatus });
    } finally {
      setLoadingArticleId(null);
    }
  };

  const handleSave = () => {
    if (!editor) {
      return;
    }
    const validation = validateExpertArticleForm({ title, category, content });
    setTitleError(validation.titleError);
    setContentError(validation.contentError);
    if (!validation.valid) {
      return;
    }
    const payload = {
      title: title.trim(),
      category,
      content: content.trim(),
    };
    if (editor.mode === 'create') {
      createMutation.mutate(payload);
    } else {
      updateMutation.mutate({ id: editor.articleId, payload });
    }
  };

  const articlesPage = articlesQuery.data;
  const articles = articlesPage?.content ?? [];
  const removedCount = articles.filter((article) => article.status === 'REMOVED').length;
  const visibleArticles = showRemoved
    ? articles
    : articles.filter((article) => article.status !== 'REMOVED');

  return (
    <VStack gap="md">
      <HStack justify="between" align="center" gap="xs">
        <Text variant="heading">Bài viết chuyên môn</Text>
        <Button
          testID="expert.articles.create"
          label="+ Viết bài mới"
          variant="primary"
          size="sm"
          onPress={handleOpenCreate}
        />
      </HStack>

      {feedback ? (
        <Alert testID="expert.articles.feedback" tone={feedback.tone} message={feedback.message} />
      ) : null}

      {deleteTarget ? (
        <Card testID="expert.articles.delete-confirm" tone="elevated">
          <VStack gap="sm">
            <Alert
              testID="expert.articles.delete.warning"
              tone="warning"
              message={`Xác nhận gỡ bài viết "${deleteTarget.title}"? Bài viết sẽ chuyển sang trạng thái Đã gỡ.`}
            />
            <HStack gap="xs">
              <Button
                testID="expert.articles.delete.cancel"
                label="Giữ lại"
                variant="ghost"
                size="sm"
                onPress={() => setDeleteTarget(null)}
                className="flex-1"
              />
              <Button
                testID="expert.articles.delete.confirm"
                label="Xác nhận gỡ"
                variant="danger"
                size="sm"
                loading={deleteMutation.isPending}
                onPress={() => deleteMutation.mutate(deleteTarget.id)}
                className="flex-1"
              />
            </HStack>
          </VStack>
        </Card>
      ) : null}

      {editor ? (
        <ExpertArticleEditorCard
          editor={editor}
          title={title}
          category={category}
          content={content}
          titleError={titleError}
          contentError={contentError}
          formError={formError}
          saving={createMutation.isPending || updateMutation.isPending}
          onChangeTitle={(value) => {
            if (titleError) {
              setTitleError(null);
            }
            setTitle(value);
          }}
          onChangeCategory={setCategory}
          onChangeContent={(value) => {
            if (contentError) {
              setContentError(null);
            }
            setContent(value);
          }}
          onSave={handleSave}
          onCancel={resetEditor}
        />
      ) : null}

      {articlesQuery.isLoading ? (
        <Card testID="expert.articles.loading">
          <Text variant="secondary" tone="muted">
            Đang tải danh sách bài viết của bạn...
          </Text>
        </Card>
      ) : null}

      {articlesQuery.isError ? (
        <Card testID="expert.articles.error">
          <VStack gap="sm">
            <Alert
              testID="expert.articles.error.alert"
              tone="danger"
              message={mapExpertArticleErrorMessage(articlesQuery.error)}
            />
            <Button
              testID="expert.articles.retry"
              label="Thử lại"
              variant="outline"
              size="sm"
              onPress={() => void articlesQuery.refetch()}
            />
          </VStack>
        </Card>
      ) : null}

      {!articlesQuery.isLoading && !articlesQuery.isError && visibleArticles.length === 0 ? (
        <ExpertArticlesEmptyState
          hasHiddenRemoved={removedCount > 0 && !showRemoved}
          onCreate={handleOpenCreate}
        />
      ) : null}

      <RemovedArticlesToggle
        removedCount={removedCount}
        showRemoved={showRemoved}
        onToggle={() => setShowRemoved((prev) => !prev)}
      />

      {visibleArticles.map((article) => (
        <ExpertArticleCard
          key={article.id}
          article={article}
          kbSubmitting={submittingKbId === article.id}
          loadingEdit={loadingArticleId === article.id}
          onEdit={() => void handleOpenEdit(article)}
          onSubmitKb={() => kbMutation.mutate(article.id)}
          onRequestDelete={() => setDeleteTarget({ id: article.id, title: article.title })}
        />
      ))}

      {articlesPage && articlesPage.totalPages > 1 ? (
        <HStack justify="between" align="center" gap="xs">
          <Button
            testID="expert.articles.prev-page"
            label="Trang trước"
            variant="outline"
            size="sm"
            disabled={page === 0}
            onPress={() => setPage((prev) => Math.max(0, prev - 1))}
          />
          <Text variant="caption" tone="muted">
            Trang {page + 1} / {articlesPage.totalPages}
          </Text>
          <Button
            testID="expert.articles.next-page"
            label="Trang sau"
            variant="outline"
            size="sm"
            disabled={!articlesPage.hasNext}
            onPress={() => setPage((prev) => prev + 1)}
          />
        </HStack>
      ) : null}
    </VStack>
  );
}
