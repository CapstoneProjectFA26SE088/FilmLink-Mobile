import { useState } from 'react';
import { Alert, Button, HStack, Input, Text, VStack } from '@/shared/ui';
import { validateCounterOfferInput, validateRejectOfferReason } from '../model/marketplace';

export function SellerCounterOfferForm({
  offerId,
  disabled,
  isPending,
  onSubmit,
  onCancel,
}: {
  readonly offerId: number;
  readonly disabled: boolean;
  readonly isPending: boolean;
  readonly onSubmit: (
    offerId: number,
    payload: { readonly priceVnd: number; readonly justification: string },
  ) => Promise<boolean>;
  readonly onCancel: () => void;
}) {
  const [priceText, setPriceText] = useState('');
  const [justification, setJustification] = useState('');
  const [validationError, setValidationError] = useState<string | null>(null);

  const handleSubmit = async () => {
    const validated = validateCounterOfferInput(priceText, justification);
    if (validated.error !== null) {
      setValidationError(validated.error);
      return;
    }
    setValidationError(null);
    const ok = await onSubmit(offerId, {
      priceVnd: validated.priceVnd,
      justification: validated.justification,
    });
    if (ok) {
      setPriceText('');
      setJustification('');
      onCancel();
    }
  };

  return (
    <VStack gap="xs">
      <Input
        testID="marketplace.mine.item-counter-price"
        label="Mức giá phản đề xuất (VNĐ)"
        value={priceText}
        onChangeText={(text) => {
          setValidationError(null);
          setPriceText(text);
        }}
        placeholder="VD: 3150000"
        keyboardType="numeric"
      />
      <Input
        testID="marketplace.mine.item-counter-justification"
        label="Lý do phản đề xuất"
        value={justification}
        onChangeText={(text) => {
          setValidationError(null);
          setJustification(text);
        }}
        placeholder="VD: Phụ kiện zin đầy đủ và đo sáng hoạt động chuẩn"
        multiline
      />
      {validationError ? (
        <Alert
          testID="marketplace.mine.item-counter-validation"
          tone="danger"
          message={validationError}
        />
      ) : null}
      <HStack gap="xs" align="center" className="flex-wrap">
        <Button
          testID="marketplace.mine.item-counter-submit"
          label={isPending ? 'Đang gửi...' : 'Gửi phản đề xuất'}
          size="sm"
          disabled={disabled}
          onPress={() => void handleSubmit()}
        />
        <Button
          testID="marketplace.mine.item-counter-cancel"
          label="Hủy"
          size="sm"
          variant="ghost"
          disabled={disabled}
          onPress={onCancel}
        />
      </HStack>
    </VStack>
  );
}

export function SellerRejectOfferForm({
  offerId,
  disabled,
  isPending,
  onSubmit,
  onCancel,
}: {
  readonly offerId: number;
  readonly disabled: boolean;
  readonly isPending: boolean;
  readonly onSubmit: (offerId: number, reason?: string) => Promise<boolean>;
  readonly onCancel: () => void;
}) {
  const [reason, setReason] = useState('');
  const [validationError, setValidationError] = useState<string | null>(null);

  const handleSubmit = async () => {
    const validated = validateRejectOfferReason(reason);
    if (validated.error !== null) {
      setValidationError(validated.error);
      return;
    }
    setValidationError(null);
    const ok = await onSubmit(offerId, validated.reason);
    if (ok) {
      setReason('');
      onCancel();
    }
  };

  return (
    <VStack gap="xs">
      <Text variant="caption" tone="muted">
        Từ chối đề xuất sẽ kết thúc thương lượng và chuyển thiết bị sang trạng thái chờ nhận lại tại
        Lab trong 7 ngày.
      </Text>
      <Input
        testID="marketplace.mine.item-decline-reason-input"
        label="Lý do từ chối (tùy chọn)"
        value={reason}
        onChangeText={(text) => {
          setValidationError(null);
          setReason(text);
        }}
        placeholder="VD: Giá đề xuất chưa phù hợp kỳ vọng"
        multiline
      />
      {validationError ? (
        <Alert
          testID="marketplace.mine.item-decline-validation"
          tone="danger"
          message={validationError}
        />
      ) : null}
      <HStack gap="xs" align="center" className="flex-wrap">
        <Button
          testID="marketplace.mine.item-decline-confirm"
          label={isPending ? 'Đang xử lý...' : 'Xác nhận từ chối'}
          size="sm"
          variant="danger"
          disabled={disabled}
          onPress={() => void handleSubmit()}
        />
        <Button
          testID="marketplace.mine.item-decline-cancel"
          label="Hủy"
          size="sm"
          variant="ghost"
          disabled={disabled}
          onPress={onCancel}
        />
      </HStack>
    </VStack>
  );
}
