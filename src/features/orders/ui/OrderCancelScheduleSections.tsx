import { useState } from 'react';
import type { CancellationQuoteResponse } from '@/shared/api';
import { ScheduleChangeChoice } from '@/shared/domain';
import { Alert, Button, Card, HStack, Input, Text, VStack } from '@/shared/ui';
import {
  formatCancellationQuoteSummary,
  mapOrderApiError,
  SCHEDULE_CHANGE_ACTIVE_CHOICES,
  validateCancelReason,
  validateScheduleChangeInput,
} from '../model/orders';
import {
  useOrderCancelQueries,
  useScheduleChangeMutation,
} from '../queries/useOrderActionMutations';

function OrderCancellationQuotePreview({
  orderId,
  quote,
  isLoading,
  error,
}: {
  readonly orderId: number;
  readonly quote: CancellationQuoteResponse | undefined;
  readonly isLoading: boolean;
  readonly error: unknown;
}) {
  if (isLoading) {
    return (
      <Text testID={`orders.cancel-quote-loading.${orderId}`} variant="caption" tone="muted">
        Đang tính phí hủy và số tiền hoàn dự kiến...
      </Text>
    );
  }
  if (error) {
    return (
      <Alert
        testID={`orders.cancel-quote-error.${orderId}`}
        tone="warning"
        message={mapOrderApiError(error)}
      />
    );
  }
  if (!quote) {
    return null;
  }
  if (!quote.cancellable) {
    return (
      <Alert
        testID={`orders.cancel-blocked.${orderId}`}
        tone="danger"
        message={quote.reasonIfNot ?? 'Đơn hàng hiện không thể hủy.'}
      />
    );
  }
  const summary = formatCancellationQuoteSummary(quote);
  return (
    <Card testID={`orders.cancel-quote.${orderId}`} tone="default">
      <VStack gap="xs">
        <Text variant="secondary">Ước tính phí hủy & hoàn tiền</Text>
        <HStack justify="between" gap="xs">
          <Text variant="caption" tone="muted">
            Đã thanh toán ròng
          </Text>
          <Text variant="caption">{summary.netPaidLabel}</Text>
        </HStack>
        <HStack justify="between" gap="xs">
          <Text variant="caption" tone="muted">
            Phí hủy đơn
          </Text>
          <Text variant="caption">{summary.feeLabel}</Text>
        </HStack>
        <HStack justify="between" gap="xs">
          <Text variant="caption" tone="muted">
            Hoàn lại dự kiến
          </Text>
          <Text variant="secondary">{summary.refundLabel}</Text>
        </HStack>
        {quote.filmReturnRequired ? (
          <Alert
            testID={`orders.cancel-film-return-notice.${orderId}`}
            tone="warning"
            message="Phim đã tại Lab: sau khi hủy, Lab sẽ thực hiện trả phim lại cho bạn."
          />
        ) : null}
      </VStack>
    </Card>
  );
}

export function OrderCancelSection({
  orderId,
  isOpen,
  reason,
  onOpen,
  onClose,
  onChangeReason,
  onSuccess,
}: {
  readonly orderId: number;
  readonly isOpen: boolean;
  readonly reason: string;
  readonly onOpen: () => void;
  readonly onClose: () => void;
  readonly onChangeReason: (text: string) => void;
  readonly onSuccess: () => void;
}) {
  const [validationError, setValidationError] = useState<string | null>(null);
  const { quoteQuery, cancelMutation } = useOrderCancelQueries({
    orderId,
    isOpen,
    onSuccess,
  });

  if (!isOpen) {
    return (
      <Button
        testID={`orders.cancel-open.${orderId}`}
        label="Hủy đơn hàng"
        size="sm"
        variant="outline"
        onPress={() => {
          setValidationError(null);
          onOpen();
        }}
      />
    );
  }

  const isQuoteBlocked = quoteQuery.data?.cancellable === false;

  const handleConfirmCancel = async () => {
    if (isQuoteBlocked) {
      return;
    }
    const err = validateCancelReason(reason);
    if (err) {
      setValidationError(err);
      return;
    }
    setValidationError(null);
    await cancelMutation.mutateAsync(reason.trim()).catch(() => undefined);
  };

  const errorText =
    validationError ?? (cancelMutation.isError ? mapOrderApiError(cancelMutation.error) : null);

  return (
    <Card tone="muted">
      <VStack gap="sm">
        <OrderCancellationQuotePreview
          orderId={orderId}
          quote={quoteQuery.data}
          isLoading={quoteQuery.isPending}
          error={quoteQuery.isError ? quoteQuery.error : null}
        />
        <Input
          testID={`orders.cancel-reason.${orderId}`}
          label="Lý do hủy đơn (10–500 ký tự)"
          value={reason}
          onChangeText={(text) => {
            setValidationError(null);
            onChangeReason(text);
          }}
          placeholder="Ví dụ: Đổi lịch công tác nên chưa gửi cuộn phim tới Lab kịp."
          multiline
        />
        {errorText ? (
          <Alert testID={`orders.cancel-error.${orderId}`} tone="danger" message={errorText} />
        ) : null}
        <HStack gap="xs">
          <Button
            testID={`orders.cancel-submit.${orderId}`}
            label={cancelMutation.isPending ? 'Đang hủy...' : 'Xác nhận hủy'}
            size="sm"
            variant="danger"
            className="flex-1"
            disabled={isQuoteBlocked}
            loading={cancelMutation.isPending}
            onPress={() => void handleConfirmCancel()}
          />
          <Button
            testID={`orders.cancel-close.${orderId}`}
            label="Đóng"
            size="sm"
            variant="ghost"
            onPress={onClose}
          />
        </HStack>
      </VStack>
    </Card>
  );
}

export function OrderScheduleChangeSection({ orderId }: { readonly orderId: number }) {
  const [isOpen, setIsOpen] = useState(false);
  const [changeIdText, setChangeIdText] = useState('');
  const [choice, setChoice] = useState<
    typeof ScheduleChangeChoice.WAIT | typeof ScheduleChangeChoice.CANCEL
  >(ScheduleChangeChoice.WAIT);
  const [note, setNote] = useState('');
  const [validationError, setValidationError] = useState<string | null>(null);
  const [submittedNotice, setSubmittedNotice] = useState<string | null>(null);

  const scheduleMutation = useScheduleChangeMutation({
    orderId,
    onSuccess: () => {
      setSubmittedNotice('Đã gửi phản hồi dời lịch tới Phòng Lab.');
      setChangeIdText('');
      setNote('');
    },
  });

  if (!isOpen) {
    return (
      <Button
        testID={`orders.schedule-toggle.${orderId}`}
        label="Phản hồi dời lịch Lab"
        size="sm"
        variant="outline"
        onPress={() => {
          setValidationError(null);
          setSubmittedNotice(null);
          setIsOpen(true);
        }}
      />
    );
  }

  const handleSubmit = async () => {
    const validated = validateScheduleChangeInput(changeIdText, note);
    if (validated.error !== null) {
      setValidationError(validated.error);
      return;
    }
    setValidationError(null);
    setSubmittedNotice(null);
    await scheduleMutation
      .mutateAsync({
        changeId: validated.changeId,
        choice,
        note: validated.note,
      })
      .catch(() => undefined);
  };

  const errorText =
    validationError ?? (scheduleMutation.isError ? mapOrderApiError(scheduleMutation.error) : null);

  return (
    <Card testID={`orders.schedule-card.${orderId}`} tone="muted">
      <VStack gap="sm">
        <Text variant="secondary">Phản hồi đề xuất dời lịch từ Phòng Lab</Text>
        <Input
          testID={`orders.schedule-change-id.${orderId}`}
          label="Mã yêu cầu dời lịch (ID)"
          value={changeIdText}
          onChangeText={(text) => {
            setValidationError(null);
            setSubmittedNotice(null);
            setChangeIdText(text);
          }}
          keyboardType="numeric"
          placeholder="Ví dụ: 12"
        />
        <VStack gap="xs">
          <Text variant="caption" tone="muted">
            Chọn phương án xử lý
          </Text>
          <HStack gap="xs">
            {SCHEDULE_CHANGE_ACTIVE_CHOICES.map((option) => (
              <Button
                key={option.choice}
                testID={`orders.schedule-choice.${option.choice.toLowerCase()}.${orderId}`}
                label={option.label}
                size="sm"
                variant={choice === option.choice ? 'primary' : 'outline'}
                className="flex-1"
                onPress={() => {
                  setValidationError(null);
                  setChoice(option.choice);
                }}
              />
            ))}
            <Button
              testID={`orders.schedule-choice.transfer.${orderId}`}
              label="Chuyển Lab"
              size="sm"
              variant="outline"
              className="flex-1"
              disabled
              onPress={() => undefined}
            />
          </HStack>
          <Text variant="caption" tone="muted">
            Chức năng chuyển sang Lab khác (TRANSFER) hiện đang tạm khóa.
          </Text>
        </VStack>
        <Input
          testID={`orders.schedule-note.${orderId}`}
          label="Ghi chú (tùy chọn, tối đa 300 ký tự)"
          value={note}
          onChangeText={(text) => {
            setValidationError(null);
            setNote(text);
          }}
          multiline
          placeholder="Ví dụ: Đồng ý chờ Lab hoàn thiện thêm 2 ngày."
        />
        {errorText ? (
          <Alert testID={`orders.schedule-error.${orderId}`} tone="danger" message={errorText} />
        ) : null}
        {submittedNotice ? (
          <Alert
            testID={`orders.schedule-success.${orderId}`}
            tone="success"
            message={submittedNotice}
          />
        ) : null}
        <HStack gap="xs">
          <Button
            testID={`orders.schedule-submit.${orderId}`}
            label={scheduleMutation.isPending ? 'Đang gửi...' : 'Gửi phản hồi'}
            size="sm"
            variant="primary"
            className="flex-1"
            loading={scheduleMutation.isPending}
            onPress={() => void handleSubmit()}
          />
          <Button
            testID={`orders.schedule-close.${orderId}`}
            label="Đóng"
            size="sm"
            variant="ghost"
            onPress={() => setIsOpen(false)}
          />
        </HStack>
      </VStack>
    </Card>
  );
}
