import { useState } from 'react';
import type { ConsignmentExpiryChoiceRequest } from '@/shared/api';
import { CONSIGNMENT_EXPIRY_CHOICE_LABELS, ConsignmentExpiryChoice } from '@/shared/domain';
import { formatVnd } from '@/shared/lib';
import { Alert, Button, Card, HStack, Input, Text, VStack } from '@/shared/ui';
import { validateExpiryChoiceForm } from '../model/marketplace';

function ExpiryChoiceFeedbackAlerts({
  validationError,
  apiError,
  successMessage,
}: {
  readonly validationError: string | null;
  readonly apiError: string | null;
  readonly successMessage: string | null;
}) {
  const errorMessage = validationError ?? apiError;
  return (
    <>
      {errorMessage ? (
        <Alert testID="marketplace.mine.expiry-choice.error" tone="danger" message={errorMessage} />
      ) : null}
      {successMessage ? (
        <Alert
          testID="marketplace.mine.expiry-choice.success"
          tone="success"
          message={successMessage}
        />
      ) : null}
    </>
  );
}

function ExpiryChoiceFormFields({
  choice,
  newPriceText,
  justification,
  isPending,
  onSelectChoice,
  onChangePrice,
  onChangeJustification,
  onSubmit,
}: {
  readonly choice: ConsignmentExpiryChoice;
  readonly newPriceText: string;
  readonly justification: string;
  readonly isPending: boolean;
  readonly onSelectChoice: (next: ConsignmentExpiryChoice) => void;
  readonly onChangePrice: (text: string) => void;
  readonly onChangeJustification: (text: string) => void;
  readonly onSubmit: () => void;
}) {
  return (
    <VStack gap="xs">
      <HStack gap="xs" className="flex-wrap">
        <Button
          testID="marketplace.mine.expiry-choice.option.EXTEND"
          label={CONSIGNMENT_EXPIRY_CHOICE_LABELS[ConsignmentExpiryChoice.EXTEND]}
          size="sm"
          variant={choice === ConsignmentExpiryChoice.EXTEND ? 'primary' : 'outline'}
          disabled={isPending}
          onPress={() => onSelectChoice(ConsignmentExpiryChoice.EXTEND)}
        />
        <Button
          testID="marketplace.mine.expiry-choice.option.REDUCE_PRICE"
          label={CONSIGNMENT_EXPIRY_CHOICE_LABELS[ConsignmentExpiryChoice.REDUCE_PRICE]}
          size="sm"
          variant={choice === ConsignmentExpiryChoice.REDUCE_PRICE ? 'primary' : 'outline'}
          disabled={isPending}
          onPress={() => onSelectChoice(ConsignmentExpiryChoice.REDUCE_PRICE)}
        />
        <Button
          testID="marketplace.mine.expiry-choice.option.TAKE_BACK"
          label={CONSIGNMENT_EXPIRY_CHOICE_LABELS[ConsignmentExpiryChoice.TAKE_BACK]}
          size="sm"
          variant={choice === ConsignmentExpiryChoice.TAKE_BACK ? 'primary' : 'outline'}
          disabled={isPending}
          onPress={() => onSelectChoice(ConsignmentExpiryChoice.TAKE_BACK)}
        />
      </HStack>

      {choice === ConsignmentExpiryChoice.REDUCE_PRICE ? (
        <VStack gap="xs">
          <Input
            testID="marketplace.mine.expiry-choice.price"
            label="Giá đề xuất mới (VNĐ)"
            value={newPriceText}
            onChangeText={onChangePrice}
            keyboardType="numeric"
            placeholder="Ví dụ: 3500000"
          />
          <Input
            testID="marketplace.mine.expiry-choice.justification"
            label="Ghi chú đề xuất (tùy chọn)"
            value={justification}
            onChangeText={onChangeJustification}
            placeholder="Lý do điều chỉnh giá..."
            multiline
          />
        </VStack>
      ) : null}

      <Button
        testID="marketplace.mine.expiry-choice.submit"
        label={isPending ? 'Đang gửi...' : 'Gửi lựa chọn'}
        size="sm"
        variant="primary"
        loading={isPending}
        disabled={isPending}
        onPress={onSubmit}
      />
    </VStack>
  );
}

export function SellerExpiryChoiceSection({
  listingId,
  currentPriceVnd,
  isPending,
  apiError,
  successMessage,
  onSubmitChoice,
}: {
  readonly listingId: number;
  readonly currentPriceVnd: number | null;
  readonly isPending: boolean;
  readonly apiError: string | null;
  readonly successMessage: string | null;
  readonly onSubmitChoice: (
    listingId: number,
    payload: ConsignmentExpiryChoiceRequest,
  ) => Promise<boolean>;
}) {
  const [expanded, setExpanded] = useState(false);
  const [choice, setChoice] = useState<ConsignmentExpiryChoice>(ConsignmentExpiryChoice.EXTEND);
  const [newPriceText, setNewPriceText] = useState('');
  const [justification, setJustification] = useState('');
  const [validationError, setValidationError] = useState<string | null>(null);

  const handleSubmit = async () => {
    const result = validateExpiryChoiceForm({
      choice,
      newPriceText,
      currentPriceVnd,
      justification,
    });
    if (!result.ok) {
      setValidationError(result.error);
      return;
    }
    setValidationError(null);
    const ok = await onSubmitChoice(listingId, result.payload);
    if (ok) {
      setExpanded(false);
      setNewPriceText('');
      setJustification('');
    }
  };

  return (
    <Card tone="muted">
      <VStack gap="xs">
        <HStack justify="between" align="center" gap="xs" className="flex-wrap">
          <Text variant="secondary" className="font-semibold">
            Xử lý khi tin đăng hết hạn
          </Text>
          <Button
            testID="marketplace.mine.expiry-choice.toggle"
            label={expanded ? 'Thu gọn' : 'Chọn phương án'}
            size="sm"
            variant="outline"
            onPress={() => {
              setValidationError(null);
              setExpanded((prev) => !prev);
            }}
          />
        </HStack>

        {currentPriceVnd !== null ? (
          <Text variant="caption" tone="muted">
            {`Giá mở bán hiện tại: ${formatVnd(currentPriceVnd)}`}
          </Text>
        ) : null}

        {expanded ? (
          <ExpiryChoiceFormFields
            choice={choice}
            newPriceText={newPriceText}
            justification={justification}
            isPending={isPending}
            onSelectChoice={(next) => {
              setValidationError(null);
              setChoice(next);
            }}
            onChangePrice={(text) => {
              if (validationError) {
                setValidationError(null);
              }
              setNewPriceText(text);
            }}
            onChangeJustification={setJustification}
            onSubmit={() => void handleSubmit()}
          />
        ) : null}

        <ExpiryChoiceFeedbackAlerts
          validationError={validationError}
          apiError={apiError}
          successMessage={successMessage}
        />
      </VStack>
    </Card>
  );
}
