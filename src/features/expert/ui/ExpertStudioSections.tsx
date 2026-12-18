import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import {
  type ExpertArticleCategory,
  type ExpertArticleKbStatus,
  type ExpertArticleResponse,
  filmLinkApi,
  filmLinkQueryKeys,
  type SaveExpertArticleRequest,
} from '@/shared/api';
import { MAX_EXPERT_ARTICLE_CONTENT_CHARS, MAX_EXPERT_ARTICLE_TITLE_CHARS } from '@/shared/domain';
import { useRefreshOnFocus } from '@/shared/hooks';
import { formatDateTimeVn } from '@/shared/lib';
import {
  Alert,
  type AlertTone,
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
import {
  canSubmitArticleToKb,
  EXPERT_ARTICLE_CATEGORY_OPTIONS,
  getExpertArticleCategoryLabel,
  getExpertArticleKbStatusMeta,
  getExpertArticleStatusMeta,
  mapExpertArticleErrorMessage,
  validateExpertArticleForm,
} from '../model/expert';

type EditorState =
  | { readonly mode: 'create' }
  | { readonly mode: 'edit'; readonly articleId: number; readonly kbStatus: ExpertArticleKbStatus };

function ExpertArticleEditorCard({
  editor,
  title,
  category,
  content,
  titleError,
  contentError,
  formError,
  saving,
  onChangeTitle,
  onChangeCategory,
  onChangeContent,
  onSave,
  onCancel,
}: {
  readonly editor: EditorState;
  readonly title: string;
  readonly category: ExpertArticleCategory;
  readonly content: string;
  readonly titleError: string | null;
  readonly contentError: string | null;
  readonly formError: string | null;
  readonly saving: boolean;
  readonly onChangeTitle: (value: string) => void;
  readonly onChangeCategory: (value: ExpertArticleCategory) => void;
  readonly onChangeContent: (value: string) => void;
  readonly onSave: () => void;
  readonly onCancel: () => void;
}) {
  return (
    <Card testID="expert.articles.editor" tone="elevated">
      <VStack gap="md">
        <Text variant="heading">
          {editor.mode === 'create' ? 'Viết bài chuyên môn mới' : 'Chỉnh sửa bài viết'}
        </Text>

        {editor.mode === 'edit' && editor.kbStatus === 'APPROVED' ? (
          <Alert
            testID="expert.articles.kb-warning"
            tone="warning"
            message="Bài viết đang nằm trong Knowledge Base. Khi lưu chỉnh sửa, trạng thái KB sẽ tự động đặt lại về Chờ duyệt và tạm rời khỏi KB cho tới khi được phê duyệt lại."
          />
        ) : null}

        <FilterChipGroup
          testIDPrefix="expert.articles.category"
          label="Chủ đề bài viết"
          options={EXPERT_ARTICLE_CATEGORY_OPTIONS}
          value={category}
          onChange={onChangeCategory}
        />

        <Input
          testID="expert.articles.title"
          label="Tiêu đề bài viết"
          required
          helperText={`Từ 10 đến ${MAX_EXPERT_ARTICLE_TITLE_CHARS} ký tự (${title.trim().length}/${MAX_EXPERT_ARTICLE_TITLE_CHARS})`}
          placeholder="VD: Kiểm soát nhiệt độ tráng phim C-41 chuẩn lab"
          value={title}
          onChangeText={onChangeTitle}
          error={titleError}
        />

        <Input
          testID="expert.articles.content"
          label="Nội dung Markdown"
          required
          helperText={`Từ 100 đến ${MAX_EXPERT_ARTICLE_CONTENT_CHARS} ký tự (${content.trim().length}/${MAX_EXPERT_ARTICLE_CONTENT_CHARS})`}
          placeholder="Nhập hướng dẫn kỹ thuật, thông số thuốc, lưu ý bảo quản bằng Markdown..."
          value={content}
          onChangeText={onChangeContent}
          multiline
          error={contentError}
        />

        {formError ? (
          <Alert testID="expert.articles.form-error" tone="danger" message={formError} />
        ) : null}

        <HStack gap="xs">
          <Button
            testID="expert.articles.cancel"
            label="Hủy"
            variant="ghost"
            size="sm"
            onPress={onCancel}
            className="flex-1"
          />
          <Button
            testID="expert.articles.save"
            label={editor.mode === 'create' ? 'Xuất bản bài viết' : 'Lưu thay đổi'}
            variant="primary"
            size="sm"
            loading={saving}
            onPress={onSave}
            className="flex-1"
          />
        </HStack>
      </VStack>
    </Card>
  );
}

function ExpertArticleCard({
  article,
  kbSubmitting,
  loadingEdit,
  onEdit,
  onSubmitKb,
  onRequestDelete,
}: {
  readonly article: ExpertArticleResponse;
  readonly kbSubmitting: boolean;
  readonly loadingEdit: boolean;
  readonly onEdit: () => void;
  readonly onSubmitKb: () => void;
  readonly onRequestDelete: () => void;
}) {
  const statusMeta = getExpertArticleStatusMeta(article.status);
  const kbMeta = getExpertArticleKbStatusMeta(article.kbStatus);
  const kbSubmittable = canSubmitArticleToKb(article);

  return (
    <Card testID={`expert.articles.card.${article.id}`} tone="elevated">
      <VStack gap="sm">
        <HStack gap="xs" align="center" className="flex-wrap">
          <Badge label={getExpertArticleCategoryLabel(article.category)} tone="brand" />
          <Badge label={statusMeta.label} tone={statusMeta.tone} />
          <Badge label={kbMeta.label} tone={kbMeta.tone} />
        </HStack>

        <Text variant="heading">{article.title}</Text>
        <Text variant="secondary" tone="secondary">
          {article.excerpt}
        </Text>
        <Text variant="caption" tone="muted">
          Cập nhật: {formatDateTimeVn(article.updatedAt)} · Phiên bản v{article.version}
        </Text>

        {article.kbStatus === 'REJECTED' && article.kbRejectionReason ? (
          <Alert
            testID={`expert.articles.kb-rejection.${article.id}`}
            tone="danger"
            message={`Lý do từ chối KB: ${article.kbRejectionReason}`}
          />
        ) : null}

        {article.status !== 'REMOVED' ? (
          <HStack gap="xs" className="flex-wrap">
            <Button
              testID={`expert.articles.edit.${article.id}`}
              label="Sửa"
              variant="outline"
              size="sm"
              loading={loadingEdit}
              onPress={onEdit}
            />
            <Button
              testID={`expert.articles.submit-kb.${article.id}`}
              label="Gửi duyệt KB"
              variant="primary"
              size="sm"
              disabled={!kbSubmittable}
              loading={kbSubmitting}
              onPress={onSubmitKb}
            />
            <Button
              testID={`expert.articles.delete.${article.id}`}
              label="Xóa"
              variant="ghost"
              size="sm"
              onPress={onRequestDelete}
            />
          </HStack>
        ) : null}
      </VStack>
    </Card>
  );
}

export function ExpertArticlesSection() {
  const queryClient = useQueryClient();
  const [page, setPage] = useState(0);
  const [editor, setEditor] = useState<EditorState | null>(null);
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

  const articlesQuery = useQuery({
    queryKey: filmLinkQueryKeys.expert.myArticles({ page, size: 20 }),
    queryFn: () => filmLinkApi.fetchMyExpertArticles({ page, size: 20 }),
  });

  useRefreshOnFocus(() => {
    void articlesQuery.refetch();
  });

  const invalidateArticleCaches = () => {
    void queryClient.invalidateQueries({ queryKey: filmLinkQueryKeys.expert.all });
    void queryClient.invalidateQueries({ queryKey: filmLinkQueryKeys.community.articles() });
  };

  const resetEditor = () => {
    setEditor(null);
    setTitle('');
    setCategory('TUTORIAL');
    setContent('');
    setTitleError(null);
    setContentError(null);
    setFormError(null);
  };

  const createMutation = useMutation({
    mutationFn: (payload: SaveExpertArticleRequest) => filmLinkApi.createExpertArticle(payload),
    onSuccess: () => {
      resetEditor();
      setFeedback({ tone: 'success', message: 'Đã xuất bản bài viết mới.' });
      invalidateArticleCaches();
    },
    onError: (err) => {
      setFormError(mapExpertArticleErrorMessage(err));
    },
  });

  const updateMutation = useMutation({
    mutationFn: ({
      id,
      payload,
    }: {
      readonly id: number;
      readonly payload: SaveExpertArticleRequest;
    }) => filmLinkApi.updateExpertArticle(id, payload),
    onSuccess: () => {
      resetEditor();
      setFeedback({ tone: 'success', message: 'Đã cập nhật nội dung bài viết.' });
      invalidateArticleCaches();
    },
    onError: (err) => {
      setFormError(mapExpertArticleErrorMessage(err));
    },
  });

  const kbMutation = useMutation({
    mutationFn: (articleId: number) => filmLinkApi.submitExpertArticleToKb(articleId),
    onMutate: (articleId) => {
      setSubmittingKbId(articleId);
    },
    onSuccess: () => {
      setFeedback({
        tone: 'success',
        message: 'Đã gửi bài viết vào hàng chờ duyệt Knowledge Base.',
      });
      invalidateArticleCaches();
    },
    onError: (err) => {
      setFeedback({ tone: 'danger', message: mapExpertArticleErrorMessage(err) });
    },
    onSettled: () => {
      setSubmittingKbId(null);
    },
  });

  const deleteMutation = useMutation({
    mutationFn: (articleId: number) => filmLinkApi.deleteExpertArticle(articleId),
    onSuccess: () => {
      setDeleteTarget(null);
      setFeedback({ tone: 'info', message: 'Đã gỡ bài viết khỏi danh sách hiển thị.' });
      invalidateArticleCaches();
    },
    onError: (err) => {
      setDeleteTarget(null);
      setFeedback({ tone: 'danger', message: mapExpertArticleErrorMessage(err) });
    },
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

      {!articlesQuery.isLoading && !articlesQuery.isError && articles.length === 0 ? (
        <EmptyState
          testID="expert.articles.empty"
          actionTestID="expert.articles.empty-create"
          title="Chưa có bài viết chuyên môn nào"
          description="Xuất bản bài viết kỹ thuật analog và gửi duyệt vào Knowledge Base cho cộng đồng FilmLink."
          actionLabel="Viết bài viết đầu tiên"
          onAction={handleOpenCreate}
        />
      ) : null}

      {articles.map((article) => (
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
