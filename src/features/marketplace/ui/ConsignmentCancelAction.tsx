import { useState } from 'react';
import { Alert, Button, Card, HStack, Input, Text, VStack } from '@/shared/ui';

const MAX_CANCEL_REASON_CHARS = 300;

export function ConsignmentCancelAction({
  testIDPrefix,
  triggerLabel,
  confirmTitle,
  confirmDescription,
  confirmLabel,
  isPending,
  errorMessage,
  onConfirm,
}: {
  readonly testIDPrefix: string;
  readonly triggerLabel: string;
  readonly confirmTitle: string;
  readonly confirmDescription: string;
  readonly confirmLabel: string;
  readonly isPending: boolean;
  readonly errorMessage: string | null;
  readonly onConfirm: (reason?: string) => void;
}) {
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState('');

  if (!open) {
    return (
      <Button
        testID={`${testIDPrefix}.open`}
        label={triggerLabel}
        size="sm"
        variant="outline"
        onPress={() => setOpen(true)}
      />
    );
  }

  const trimmed = reason.trim();
  const reasonError =
    trimmed.length > MAX_CANCEL_REASON_CHARS
      ? `Lý do hủy tối đa ${MAX_CANCEL_REASON_CHARS} ký tự.`
      : undefined;

  return (
    <Card testID={`${testIDPrefix}.card`} tone="warning" className="p-3">
      <VStack gap="xs">
        <Text variant="secondary">{confirmTitle}</Text>
        <Text variant="caption" tone="secondary">
          {confirmDescription}
        </Text>
        <Input
          testID={`${testIDPrefix}.reason`}
          label="Lý do hủy (không bắt buộc)"
          placeholder="Nhập lý do hủy nếu cần..."
          value={reason}
          onChangeText={setReason}
          multiline
          error={reasonError}
        />
        {errorMessage ? (
          <Alert testID={`${testIDPrefix}.error`} tone="danger" message={errorMessage} />
        ) : null}
        <HStack gap="xs">
          <Button
            testID={`${testIDPrefix}.confirm`}
            label={confirmLabel}
            size="sm"
            variant="danger"
            loading={isPending}
            disabled={isPending || Boolean(reasonError)}
            className="flex-1"
            onPress={() => onConfirm(trimmed.length > 0 ? trimmed : undefined)}
          />
          <Button
            testID={`${testIDPrefix}.dismiss`}
            label="Đóng"
            size="sm"
            variant="ghost"
            disabled={isPending}
            onPress={() => {
              setOpen(false);
              setReason('');
            }}
          />
        </HStack>
      </VStack>
    </Card>
  );
}
