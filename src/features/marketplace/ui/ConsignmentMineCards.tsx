import { useState } from 'react';
import type { PayoutAccountResponse } from '@/shared/api';
import { ConsignmentSaleStatus, ErrorCode, validatePayoutAccountInput } from '@/shared/domain';
import {
  formatDateTimeVn,
  formatVnd,
  hasErrorCode,
  type SavedConsignmentBooking,
  type SavedConsignmentPurchase,
} from '@/shared/lib';
import { Alert, Badge, Button, Card, HStack, Input, Text, VStack } from '@/shared/ui';
import {
  formatConsignmentSlotRange,
  getBookingStatusLabel,
  getSaleStatusLabel,
  mapConsignmentApiError,
} from '../model/marketplace';
import {
  usePayoutAccountQuery,
  useUpdatePayoutAccountMutation,
} from '../queries/useConsignmentMineQueries';

function PayoutAccountForm({
  initialAccount,
  isSaving,
  saveError,
  saveSuccessMessage,
  onSave,
}: {
  readonly initialAccount: PayoutAccountResponse | null;
  readonly isSaving: boolean;
  readonly saveError: string | null;
  readonly saveSuccessMessage: string | null;
  readonly onSave: (payload: {
    readonly bankName: string;
    readonly bankAccountNumber: string;
    readonly accountHolderName: string;
  }) => void;
}) {
  const [bankName, setBankName] = useState(initialAccount?.bankName ?? '');
  const [bankAccountNumber, setBankAccountNumber] = useState(
    initialAccount?.bankAccountNumber ?? '',
  );
  const [accountHolderName, setAccountHolderName] = useState(
    initialAccount?.accountHolderName ?? '',
  );
  const [validationError, setValidationError] = useState<string | null>(null);

  const handleSubmit = () => {
    const check = validatePayoutAccountInput({
      bankName,
      bankAccountNumber,
      accountHolderName,
    });
    if (!check.valid || !check.sanitized) {
      setValidationError(check.error ?? 'Thông tin tài khoản ngân hàng không hợp lệ.');
      return;
    }
    setValidationError(null);
    onSave(check.sanitized);
  };

  const activeError = validationError ?? saveError;

  return (
    <VStack gap="sm">
      <Input
        testID="marketplace.mine.payout-bank"
        label="Ngân hàng"
        placeholder="Ví dụ: Vietcombank, Techcombank..."
        value={bankName}
        onChangeText={setBankName}
      />
      <Input
        testID="marketplace.mine.payout-number"
        label="Số tài khoản (6–30 chữ số)"
        placeholder="0011001234567"
        value={bankAccountNumber}
        onChangeText={setBankAccountNumber}
        keyboardType="numeric"
      />
      <Input
        testID="marketplace.mine.payout-holder"
        label="Tên chủ tài khoản"
        placeholder="NGUYEN VAN A"
        value={accountHolderName}
        onChangeText={setAccountHolderName}
      />
      {activeError ? (
        <Alert testID="marketplace.mine.payout-error" tone="danger" message={activeError} />
      ) : null}
      {saveSuccessMessage ? (
        <Alert testID="marketplace.mine.payout-saved" tone="success" message={saveSuccessMessage} />
      ) : null}
      <Button
        testID="marketplace.mine.payout-submit"
        label={isSaving ? 'Đang lưu...' : 'Lưu tài khoản nhận tiền'}
        variant="primary"
        size="sm"
        disabled={isSaving}
        onPress={handleSubmit}
      />
    </VStack>
  );
}

export function PayoutAccountCard({ highlighted = false }: { readonly highlighted?: boolean }) {
  const [saveSuccessMessage, setSaveSuccessMessage] = useState<string | null>(null);
  const accountQuery = usePayoutAccountQuery();
  const isNotFound =
    accountQuery.isError && hasErrorCode(accountQuery.error, ErrorCode.PAYOUT_ACCOUNT_NOT_FOUND);
  const hasLoadError = accountQuery.isError && !isNotFound;
  const updateMutation = useUpdatePayoutAccountMutation({ onSaved: setSaveSuccessMessage });

  return (
    <Card testID="marketplace.mine.payout-card" tone={highlighted ? 'elevated' : 'default'}>
      <VStack gap="sm">
        <Text variant="heading">Tài khoản nhận tiền ký gửi</Text>
        <Text variant="caption" tone="muted">
          Dùng để Admin giải ngân tiền bán thiết bị sau khi hết thời gian bảo vệ người mua.
        </Text>
        {highlighted ? (
          <Alert
            testID="marketplace.mine.payout-focus-notice"
            tone="info"
            message="Vui lòng điền thông tin tài khoản ngân hàng nhận tiền ký gửi tại đây, sau đó quay lại mục Duyệt giá."
          />
        ) : null}

        {accountQuery.isPending ? (
          <Text testID="marketplace.mine.payout-loading" variant="caption" tone="muted">
            Đang tải thông tin tài khoản nhận tiền...
          </Text>
        ) : hasLoadError ? (
          <VStack gap="xs">
            <Alert
              testID="marketplace.mine.payout-error"
              tone="danger"
              message={mapConsignmentApiError(
                accountQuery.error,
                'Không thể tải tài khoản nhận tiền.',
              )}
            />
            <Button
              testID="marketplace.mine.payout-retry"
              label="Thử lại"
              size="sm"
              variant="outline"
              onPress={() => void accountQuery.refetch()}
            />
          </VStack>
        ) : (
          <PayoutAccountForm
            key={accountQuery.data?.updatedAt ?? 'empty'}
            initialAccount={isNotFound ? null : (accountQuery.data ?? null)}
            isSaving={updateMutation.isPending}
            saveError={
              updateMutation.isError
                ? mapConsignmentApiError(
                    updateMutation.error,
                    'Không thể cập nhật tài khoản nhận tiền.',
                  )
                : null
            }
            saveSuccessMessage={saveSuccessMessage}
            onSave={(payload) => {
              setSaveSuccessMessage(null);
              updateMutation.mutate(payload);
            }}
          />
        )}
      </VStack>
    </Card>
  );
}

function LocalPurchaseCard({
  purchase,
  isChecking,
  onCheckPayment,
}: {
  readonly purchase: SavedConsignmentPurchase;
  readonly isChecking: boolean;
  readonly onCheckPayment: (purchase: SavedConsignmentPurchase) => void;
}) {
  const labLabel = purchase.labName ?? `Lab #${purchase.filmLabId}`;
  const statusTone =
    purchase.status === ConsignmentSaleStatus.AWAITING_HANDOVER ? 'success' : 'info';

  return (
    <Card tone="muted">
      <VStack gap="xs">
        <HStack justify="between" align="center" gap="xs" className="flex-wrap">
          <Text variant="secondary">Mua · #{purchase.saleCode}</Text>
          <Badge label={getSaleStatusLabel(purchase.status)} tone={statusTone} />
        </HStack>
        <Text variant="caption">{purchase.title}</Text>
        <Text variant="caption" tone="brand">
          {formatVnd(purchase.totalVnd)} · {labLabel}
        </Text>
        <Text variant="caption" tone="muted">
          Tạo lúc {formatDateTimeVn(purchase.createdAt)}
        </Text>
        {purchase.transactionCode ? (
          <Button
            testID={`marketplace.mine.check-payment.${purchase.saleId}`}
            label={isChecking ? 'Đang kiểm tra...' : 'Kiểm tra thanh toán'}
            size="sm"
            variant="outline"
            disabled={isChecking}
            onPress={() => onCheckPayment(purchase)}
          />
        ) : (
          <Text variant="caption" tone="muted">
            Chưa có mã giao dịch VNPay
          </Text>
        )}
      </VStack>
    </Card>
  );
}

export function LocalReceiptsCard({
  bookings,
  purchases,
  isHistoryLoaded,
  checkingSaleId,
  paymentCheckError,
  onCheckPayment,
}: {
  readonly bookings: readonly SavedConsignmentBooking[];
  readonly purchases: readonly SavedConsignmentPurchase[];
  readonly isHistoryLoaded: boolean;
  readonly checkingSaleId: number | null;
  readonly paymentCheckError: string | null;
  readonly onCheckPayment: (purchase: SavedConsignmentPurchase) => void;
}) {
  const showEmpty = isHistoryLoaded && bookings.length === 0 && purchases.length === 0;

  return (
    <Card>
      <VStack gap="sm">
        <Text variant="heading">Lịch hẹn & Đơn mua gần đây</Text>
        <Text variant="caption" tone="muted">
          Lưu cục bộ theo tài khoản hiện tại trên thiết bị và tự xóa khi đăng xuất.
        </Text>

        {paymentCheckError ? (
          <Alert
            testID="marketplace.mine.payment-error"
            tone="warning"
            message={paymentCheckError}
          />
        ) : null}

        {!isHistoryLoaded ? (
          <Text variant="caption" tone="muted">
            Đang tải lịch sử ký gửi trên thiết bị...
          </Text>
        ) : null}

        {showEmpty ? (
          <Text testID="marketplace.mine.receipts-empty" variant="caption" tone="muted">
            Chưa có lịch hẹn ký gửi hoặc đơn mua nào được lưu trên thiết bị.
          </Text>
        ) : null}

        {purchases.length > 0 || bookings.length > 0 ? (
          <VStack gap="sm">
            {purchases.map((purchase) => (
              <LocalPurchaseCard
                key={`sale-${purchase.saleId}`}
                purchase={purchase}
                isChecking={checkingSaleId === purchase.saleId}
                onCheckPayment={onCheckPayment}
              />
            ))}

            {bookings.map((booking) => (
              <Card key={`booking-${booking.bookingId}`} tone="muted">
                <VStack gap="xs">
                  <HStack justify="between" align="center" gap="xs" className="flex-wrap">
                    <Text variant="secondary">Ký gửi · #{booking.bookingCode}</Text>
                    <Badge label={getBookingStatusLabel(booking.status)} tone="info" />
                  </HStack>
                  <Text variant="caption">{booking.itemName}</Text>
                  <Text variant="caption" tone="secondary">
                    {booking.labName ?? `Lab #${booking.filmLabId}`} ·{' '}
                    {formatConsignmentSlotRange(booking.slotStartAt, booking.slotEndAt)}
                  </Text>
                  <Text variant="caption" tone="muted">
                    Ngày hẹn: {formatDateTimeVn(booking.slotStartAt)}
                  </Text>
                </VStack>
              </Card>
            ))}
          </VStack>
        ) : null}
      </VStack>
    </Card>
  );
}
