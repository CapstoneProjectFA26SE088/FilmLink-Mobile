import type { ForumAnswerResponse } from '@/shared/api';
import { Button, HStack } from '@/shared/ui';

export function ForumAnswerActions({
  answer,
  isThreadAuthor,
  isSelfAnswer,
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
  readonly deletePending: boolean;
  readonly onAccept: (answerId: number) => void;
  readonly onClearAccepted: () => void;
  readonly onEdit: (answer: ForumAnswerResponse) => void;
  readonly onDelete: (answerId: number) => void;
  readonly onReport: (answer: ForumAnswerResponse) => void;
  readonly onOpenProfile: (accountId: number) => void;
}) {
  return (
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
            onPress={onClearAccepted}
          />
        ) : (
          <Button
            testID={`community.forum.answer.accept.${answer.id}`}
            label="Chọn hữu ích"
            size="sm"
            variant="outline"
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
  );
}
