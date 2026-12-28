import { useState } from 'react';
import type { PayAtLabCollectionResponse } from '@/shared/api';
import { formatDateTimeVn, formatVnd } from '@/shared/lib';
import { Alert, Badge, Button, Card, HStack, Input, Text, VStack } from '@/shared/ui';
import {
  getPayAtLabConfirmationMeta,
  mapPayAtLabApiError,
  validatePayAtLabDisputeReason,
} from '../model/orders';
import { usePayAtLabCollectionMutations } from '../queries/useOrderActionMutations';

function PayAtLabActionControls({
  disputeOpen,
  reason,
  confirmPending,
  disputePending,
  onConfirm,
  onToggleDispute,
  onChangeReason,
  onSubmitDispute,
}: {
  readonly disputeOpen: boolean;
  readonly reason: string;
  readonly confirmPending: boolean;
  readonly disputePending: boolean;
  readonly onConfirm: () => void;
  readonly onToggleDispute: () => void;
  readonly onChangeReason: (text: string) => void;
  readonly onSubmitDispute: () => void;
}) {
  const anyPending = confirmPending || disputePending;
  return (
    <VStack gap="xs">
      <HStack gap="xs" align="center" className="flex-wrap">
        <Button
          testID="orders.pay-at-lab.confirm"
          label={confirmPending ? 'Đang xác nhận...' : 'Xác nhận đã thanh toán tại Lab'}
          size="sm"
          variant="primary"
          loading={confirmPending}
          disabled={anyPending}
          onPress={onConfirm}
        />
        <Button
          testID="orders.pay-at-lab.dispute-toggle"
          label={disputeOpen ? 'Đóng phản đối' : 'Phản đối bản ghi thu tiền'}
          size="sm"
          variant="outline"
          disabled={anyPending}
          onPress={onToggleDispute}
        />
      </HStack>

      {disputeOpen ? (
        <VStack gap="xs">
          <Input
            testID="orders.pay-at-lab.dispute-reason"
            label="Lý do phản đối (tối thiểu 20 ký tự)"
            value={reason}
            onChangeText={onChangeReason}
            placeholder="Mô tả chi tiết sai lệch số tiền hoặc thời gian thu tiền..."
            multiline
          />
          <Button
            testID="orders.pay-at-lab.dispute-submit"
            label={disputePending ? 'Đang gửi...' : 'Gửi phản đối'}
            size="sm"
            variant="danger"
            loading={disputePending}
            disabled={anyPending}
            onPress={onSubmitDispute}
          />
        </VStack>
      ) : null}
    </VStack>
  );
}

function PayAtLabFeedback({
  validationError,
  mutationError,
  successMessage,
}: {
  readonly validationError: string | null;
  readonly mutationError: unknown;
  readonly successMessage: string | null;
}) {
  const errorMessage =
    validationError ?? (mutationError ? mapPayAtLabApiError(mutationError) : null);
  return (
    <>
      {errorMessage ? (
        <Alert testID="orders.pay-at-lab.error" tone="danger" message={errorMessage} />
      ) : null}
      {successMessage ? (
        <Alert testID="orders.pay-at-lab.success" tone="success" message={successMessage} />
      ) : null}
    </>
  );
}

export function OrderPayAtLabSection({
  orderId,
  collection,
}: {
  readonly orderId: number;
  readonly collection: PayAtLabCollectionResponse;
}) {
  const [disputeOpen, setDisputeOpen] = useState(false);
  const [reason, setReason] = useState('');
  const [validationError, setValidationError] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  const { confirmMutation, disputeMutation } = usePayAtLabCollectionMutations(orderId);
  const statusMeta = getPayAtLabConfirmationMeta(collection.confirmationStatus);
  const isAwaiting = collection.confirmationStatus === 'AWAITING_CONFIRMATION';

  const handleConfirm = async () => {
    setValidationError(null);
    setSuccessMessage(null);
    try {
      await confirmMutation.mutateAsync();
      setDisputeOpen(false);
      setReason('');
      setSuccessMessage('Đã xác nhận bản ghi thu tiền tại Phòng Lab.');
    } catch {
      return;
    }
  };

  const handleDisputeSubmit = async () => {
    setSuccessMessage(null);
    const error = validatePayAtLabDisputeReason(reason);
    if (error) {
      setValidationError(error);
      return;
    }
    setValidationError(null);
    try {
      await disputeMutation.mutateAsync(reason.trim());
      setDisputeOpen(false);
      setReason('');
      setSuccessMessage('Đã gửi phản đối thanh toán và tạo khiếu nại tự động để đối soát.');
    } catch {
      return;
    }
  };

  return (
    <Card testID="orders.pay-at-lab.card" tone={isAwaiting ? 'warning' : 'muted'}>
      <VStack gap="xs">
        <HStack justify="between" align="center" gap="xs" className="flex-wrap">
          <Text variant="secondary" className="font-semibold">
            Thu tiền tại Phòng Lab
          </Text>
          <Badge label={statusMeta.label} tone={statusMeta.tone} />
        </HStack>

        <Text variant="heading" tone="brand" tabularNums>
          {formatVnd(collection.amountVnd)}
        </Text>

        {collection.collectedAt ? (
          <Text variant="caption" tone="secondary">
            {`Ghi nhận lúc ${formatDateTimeVn(collection.collectedAt)}`}
          </Text>
        ) : null}

        {isAwaiting && collection.confirmationDueAt ? (
          <Text variant="caption" tone="muted">
            {`Vui lòng phản hồi trước ${formatDateTimeVn(collection.confirmationDueAt)}`}
          </Text>
        ) : null}

        {collection.confirmedAt ? (
          <Text variant="caption" tone="muted">
            {`Đã xác nhận lúc ${formatDateTimeVn(collection.confirmedAt)}`}
          </Text>
        ) : null}

        {isAwaiting ? (
          <PayAtLabActionControls
            disputeOpen={disputeOpen}
            reason={reason}
            confirmPending={confirmMutation.isPending}
            disputePending={disputeMutation.isPending}
            onConfirm={() => void handleConfirm()}
            onToggleDispute={() => {
              setValidationError(null);
              setDisputeOpen((prev) => !prev);
            }}
            onChangeReason={(text) => {
              if (validationError) {
                setValidationError(null);
              }
              setReason(text);
            }}
            onSubmitDispute={() => void handleDisputeSubmit()}
          />
        ) : null}

        <PayAtLabFeedback
          validationError={validationError}
          mutationError={confirmMutation.error ?? disputeMutation.error}
          successMessage={successMessage}
        />
      </VStack>
    </Card>
  );
}
