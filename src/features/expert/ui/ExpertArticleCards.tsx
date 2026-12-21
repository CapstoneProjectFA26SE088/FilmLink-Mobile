import type {
  ExpertArticleCategory,
  ExpertArticleKbStatus,
  ExpertArticleResponse,
} from '@/shared/api';
import { MAX_EXPERT_ARTICLE_CONTENT_CHARS, MAX_EXPERT_ARTICLE_TITLE_CHARS } from '@/shared/domain';
import { formatDateTimeVn } from '@/shared/lib';
import {
  Alert,
  Badge,
  Button,
  Card,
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
} from '../model/expert';

export type ExpertArticleEditorState =
  | { readonly mode: 'create' }
  | { readonly mode: 'edit'; readonly articleId: number; readonly kbStatus: ExpertArticleKbStatus };

export function ExpertArticleEditorCard({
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
  readonly editor: ExpertArticleEditorState;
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

export function ExpertArticleCard({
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
