import type { ForumAnswerResponse, ForumThreadResponse } from '@/shared/api';
import { formatDateTimeVn } from '@/shared/lib';
import {
  Alert,
  Badge,
  Button,
  Card,
  EmptyState,
  HStack,
  Icon,
  Input,
  Text,
  VStack,
} from '@/shared/ui';
import { getForumTopicLabel, MAX_FORUM_CONTENT_CHARS } from '../model/forum';

export function ForumThreadSummaryCard({
  thread,
  deletePending,
  onOpenProfile,
  onEdit,
  onDelete,
  onReport,
}: {
  readonly thread: ForumThreadResponse;
  readonly deletePending: boolean;
  readonly onOpenProfile: (accountId: number) => void;
  readonly onEdit: () => void;
  readonly onDelete: () => void;
  readonly onReport: () => void;
}) {
  return (
    <Card testID="community.forum.detail.card">
      <VStack gap="sm">
        <HStack gap="xs" align="center" className="flex-wrap">
          <Badge label={getForumTopicLabel(thread.topic)} tone="brand" />
          {thread.locked ? <Badge label="Đã khóa" tone="warning" /> : null}
          {thread.hasAcceptedAnswer ? <Badge label="Đã giải đáp" tone="success" /> : null}
        </HStack>
        <Text variant="title">{thread.title}</Text>
        <HStack justify="between" align="center" gap="xs" className="flex-wrap">
          <Text variant="caption" tone="muted" className="min-w-0 shrink">
            {`${thread.author.displayName} · ${formatDateTimeVn(thread.createdAt)}`}
          </Text>
          <Button
            testID="community.forum.detail.author-profile"
            label="Xem hồ sơ"
            size="sm"
            variant="ghost"
            onPress={() => onOpenProfile(thread.author.accountId)}
          />
        </HStack>
        <Text variant="body">{thread.content}</Text>
        <HStack gap="xs" align="center" className="flex-wrap">
          {thread.editable ? (
            <Button
              testID="community.forum.detail.edit"
              label="Chỉnh sửa"
              size="sm"
              variant="outline"
              onPress={onEdit}
            />
          ) : null}
          {thread.deletable ? (
            <Button
              testID="community.forum.detail.delete"
              label="Gỡ chủ đề"
              size="sm"
              variant="ghost"
              loading={deletePending}
              onPress={onDelete}
            />
          ) : (
            <Button
              testID="community.forum.detail.report"
              label="Báo cáo"
              size="sm"
              variant="ghost"
              icon={<Icon name="flag-outline" size="xs" tone="muted" />}
              onPress={onReport}
            />
          )}
        </HStack>
      </VStack>
    </Card>
  );
}

export function ForumAnswerCard({
  answer,
  isThreadAuthor,
  isSelfAnswer,
  acceptPending,
  deletePending,
  onAccept,
  onClearAccepted,
  onEdit,
  onDelete,
  onReport,
  onOpenProfile,
}: {
  readonly answer: ForumAnswerResponse;
  readonly isThreadAuthor: boolean;
  readonly isSelfAnswer: boolean;
  readonly acceptPending: boolean;
  readonly deletePending: boolean;
  readonly onAccept: (answerId: number) => void;
  readonly onClearAccepted: () => void;
  readonly onEdit: (answer: ForumAnswerResponse) => void;
  readonly onDelete: (answerId: number) => void;
  readonly onReport: (answer: ForumAnswerResponse) => void;
  readonly onOpenProfile: (accountId: number) => void;
}) {
  return (
    <Card
      testID={`community.forum.answer.${answer.id}`}
      tone={answer.accepted ? 'brand' : 'muted'}
      className="p-3"
    >
      <VStack gap="xs">
        <HStack justify="between" align="center" gap="xs" className="flex-wrap">
          <HStack align="center" gap="xs" className="min-w-0 shrink">
            <Text variant="secondary" className="font-semibold">
              {answer.author.displayName}
            </Text>
            {answer.author.expert ? <Badge label="Expert" tone="brand" /> : null}
          </HStack>
          {answer.accepted ? <Badge label="Câu trả lời hữu ích" tone="success" /> : null}
        </HStack>
        <Text variant="caption" tone="muted">
          {formatDateTimeVn(answer.createdAt)}
        </Text>
        <Text variant="body">{answer.content}</Text>
        <HStack gap="xs" align="center" className="flex-wrap pt-1">
          <Button
            testID={`community.forum.answer.author.${answer.id}`}
            label="Xem hồ sơ"
            size="sm"
            variant="ghost"
            onPress={() => onOpenProfile(answer.author.accountId)}
          />
          {isThreadAuthor && !isSelfAnswer ? (
            answer.accepted ? (
              <Button
                testID={`community.forum.answer.unaccept.${answer.id}`}
                label="Bỏ chọn"
                size="sm"
                variant="outline"
                disabled={acceptPending}
                onPress={onClearAccepted}
              />
            ) : (
              <Button
                testID={`community.forum.answer.accept.${answer.id}`}
                label="Chọn hữu ích"
                size="sm"
                variant="outline"
                disabled={acceptPending}
                onPress={() => onAccept(answer.id)}
              />
            )
          ) : null}
          {answer.editable ? (
            <Button
              testID={`community.forum.answer.edit.${answer.id}`}
              label="Sửa"
              size="sm"
              variant="ghost"
              onPress={() => onEdit(answer)}
            />
          ) : null}
          {answer.deletable ? (
            <Button
              testID={`community.forum.answer.delete.${answer.id}`}
              label="Xóa"
              size="sm"
              variant="ghost"
              disabled={deletePending}
              onPress={() => onDelete(answer.id)}
            />
          ) : (
            <Button
              testID={`community.forum.answer.report.${answer.id}`}
              label="Báo cáo"
              size="sm"
              variant="ghost"
              onPress={() => onReport(answer)}
            />
          )}
        </HStack>
      </VStack>
    </Card>
  );
}

export function ForumAnswersList({
  answers,
  isLoading,
  isThreadAuthor,
  currentUserId,
  acceptPending,
  deletePending,
  page,
  totalPages,
  hasNext,
  onAccept,
  onClearAccepted,
  onEdit,
  onDelete,
  onReport,
  onOpenProfile,
  onPrevPage,
  onNextPage,
}: {
  readonly answers: readonly ForumAnswerResponse[];
  readonly isLoading: boolean;
  readonly isThreadAuthor: boolean;
  readonly currentUserId: string | null;
  readonly acceptPending: boolean;
  readonly deletePending: boolean;
  readonly page: number;
  readonly totalPages: number;
  readonly hasNext: boolean;
  readonly onAccept: (answerId: number) => void;
  readonly onClearAccepted: () => void;
  readonly onEdit: (answer: ForumAnswerResponse) => void;
  readonly onDelete: (answerId: number) => void;
  readonly onReport: (answer: ForumAnswerResponse) => void;
  readonly onOpenProfile: (accountId: number) => void;
  readonly onPrevPage: () => void;
  readonly onNextPage: () => void;
}) {
  if (answers.length === 0 && !isLoading) {
    return (
      <EmptyState
        testID="community.forum.answers.empty"
        title="Chưa có câu trả lời nào"
        description="Hãy chia sẻ kinh nghiệm của bạn để hỗ trợ cộng đồng."
      />
    );
  }
  return (
    <>
      {answers.map((answer) => (
        <ForumAnswerCard
          key={answer.id}
          answer={answer}
          isThreadAuthor={isThreadAuthor}
          isSelfAnswer={
            currentUserId !== null && String(answer.author.accountId) === String(currentUserId)
          }
          acceptPending={acceptPending}
          deletePending={deletePending}
          onAccept={onAccept}
          onClearAccepted={onClearAccepted}
          onEdit={onEdit}
          onDelete={onDelete}
          onReport={onReport}
          onOpenProfile={onOpenProfile}
        />
      ))}
      {totalPages > 1 ? (
        <HStack justify="between" align="center" gap="sm">
          <Button
            testID="community.forum.answers.prev"
            label="Trước"
            size="sm"
            variant="outline"
            disabled={page === 0}
            onPress={onPrevPage}
          />
          <Text variant="caption" tone="muted">
            {`Trang ${page + 1}/${totalPages}`}
          </Text>
          <Button
            testID="community.forum.answers.next"
            label="Sau"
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

export function ForumAnswerComposerCard({
  isAuthenticated,
  answerText,
  answerError,
  isEditing,
  isPending,
  isLocked,
  onChangeText,
  onSubmit,
  onCancelEdit,
  onLogin,
}: {
  readonly isAuthenticated: boolean;
  readonly answerText: string;
  readonly answerError: string | null;
  readonly isEditing: boolean;
  readonly isPending: boolean;
  readonly isLocked: boolean;
  readonly onChangeText: (text: string) => void;
  readonly onSubmit: () => void;
  readonly onCancelEdit: () => void;
  readonly onLogin: () => void;
}) {
  if (!isAuthenticated) {
    return (
      <Card tone="muted" className="p-3">
        <VStack gap="xs">
          <Text variant="caption" tone="secondary">
            Đăng nhập tài khoản FilmLink để gửi câu trả lời.
          </Text>
          <Button
            testID="community.forum.answers.login"
            label="Đăng nhập"
            size="sm"
            variant="primary"
            onPress={onLogin}
          />
        </VStack>
      </Card>
    );
  }
  return (
    <Card testID="community.forum.answers.composer" tone="muted" className="p-3">
      <VStack gap="xs">
        <Input
          testID="community.forum.answers.input"
          label={isEditing ? 'Chỉnh sửa câu trả lời' : 'Viết câu trả lời'}
          placeholder="Chia sẻ kinh nghiệm hoặc giải pháp cụ thể..."
          value={answerText}
          onChangeText={onChangeText}
          multiline
          helperText={`${answerText.trim().length}/${MAX_FORUM_CONTENT_CHARS} ký tự`}
        />
        {answerError ? (
          <Alert testID="community.forum.answers.error" tone="danger" message={answerError} />
        ) : null}
        <HStack gap="xs">
          <Button
            testID="community.forum.answers.submit"
            label={isEditing ? 'Lưu sửa đổi' : 'Gửi câu trả lời'}
            variant="primary"
            size="sm"
            loading={isPending}
            disabled={isPending || (isLocked && !isEditing)}
            className="flex-1"
            onPress={onSubmit}
          />
          {isEditing ? (
            <Button
              testID="community.forum.answers.cancel-edit"
              label="Hủy"
              size="sm"
              variant="ghost"
              onPress={onCancelEdit}
            />
          ) : null}
        </HStack>
      </VStack>
    </Card>
  );
}
