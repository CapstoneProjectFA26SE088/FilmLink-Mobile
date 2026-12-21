import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import {
  fetchMyPayoutAccount,
  fetchPaymentByCode,
  filmLinkQueryKeys,
  type PayoutAccountResponse,
  updateMyPayoutAccount,
  verifyVnpayReturn,
} from '@/shared/api';
import { ConsignmentSaleStatus, ErrorCode, validatePayoutAccountInput } from '@/shared/domain';
import {
  formatDateTimeVn,
  formatVnd,
  hasErrorCode,
  type SavedConsignmentBooking,
  type SavedConsignmentPurchase,
} from '@/shared/lib';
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
import { VnpayCheckoutModal } from '@/shared/widgets';
import {
  CONSIGNMENT_MINE_SECTION_FILTERS,
  type ConsignmentMineSectionFilter,
  formatConsignmentSlotRange,
  getBookingStatusLabel,
  getSaleStatusLabel,
  mapConsignmentApiError,
} from '../model/marketplace';
import {
  BuyerSalesLiveCard,
  PendingOffersReviewCard,
  SellerBookingsLiveCard,
  SellerItemsLiveCard,
  SellerSalesAndPayoutsCard,
  usePendingConsignmentOffersQuery,
} from './ConsignmentMineLivePanels';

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

function PayoutAccountCard({ highlighted = false }: { readonly highlighted?: boolean }) {
  const queryClient = useQueryClient();
  const [saveSuccessMessage, setSaveSuccessMessage] = useState<string | null>(null);

  const accountQuery = useQuery({
    queryKey: filmLinkQueryKeys.payoutAccount.me(),
    queryFn: fetchMyPayoutAccount,
    retry: false,
  });

  const isNotFound =
    accountQuery.isError && hasErrorCode(accountQuery.error, ErrorCode.PAYOUT_ACCOUNT_NOT_FOUND);
  const hasLoadError = accountQuery.isError && !isNotFound;

  const updateMutation = useMutation({
    mutationFn: (payload: {
      readonly bankName: string;
      readonly bankAccountNumber: string;
      readonly accountHolderName: string;
    }) => updateMyPayoutAccount(payload),
    onSuccess: (updated) => {
      queryClient.setQueryData(filmLinkQueryKeys.payoutAccount.me(), updated);
      setSaveSuccessMessage(`Đã lưu tài khoản ${updated.bankName} (${updated.bankAccountNumber}).`);
    },
  });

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

function LocalReceiptsCard({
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

export function ConsignmentMineSection({
  bookings,
  purchases,
  isHistoryLoaded,
  onUpdatePurchaseStatus,
}: {
  readonly bookings: readonly SavedConsignmentBooking[];
  readonly purchases: readonly SavedConsignmentPurchase[];
  readonly isHistoryLoaded: boolean;
  readonly onUpdatePurchaseStatus: (saleId: number, status: ConsignmentSaleStatus) => Promise<void>;
}) {
  const queryClient = useQueryClient();
  const [sectionFilter, setSectionFilter] = useState<ConsignmentMineSectionFilter>('all');
  const [payoutHighlightNonce, setPayoutHighlightNonce] = useState(0);
  const [checkingSaleId, setCheckingSaleId] = useState<number | null>(null);
  const [paymentCheckError, setPaymentCheckError] = useState<string | null>(null);
  const [resumePaymentUrl, setResumePaymentUrl] = useState<string | null>(null);
  const [resumeSaleId, setResumeSaleId] = useState<number | null>(null);
  const [resumeTxCode, setResumeTxCode] = useState<string | null>(null);
  const pendingOffersQuery = usePendingConsignmentOffersQuery();
  const pendingOffersCount = pendingOffersQuery.data?.length ?? 0;
  const sectionFilterOptions = CONSIGNMENT_MINE_SECTION_FILTERS.map((entry) =>
    entry.value === 'offers' && pendingOffersCount > 0
      ? { value: entry.value, label: `${entry.label} (${pendingOffersCount})` }
      : entry,
  );
  const handleConfigurePayout = () => {
    setSectionFilter('all');
    setPayoutHighlightNonce((value) => value + 1);
  };

  const checkPaymentMutation = useMutation({
    mutationFn: async (purchase: SavedConsignmentPurchase) => {
      if (!purchase.transactionCode) {
        throw new Error('Missing transaction code');
      }
      const payment = await fetchPaymentByCode(purchase.transactionCode);
      return { purchase, payment };
    },
    onSuccess: async ({ purchase, payment }) => {
      setPaymentCheckError(null);
      setCheckingSaleId(null);
      if (payment.status === 'SUCCEEDED') {
        await onUpdatePurchaseStatus(purchase.saleId, ConsignmentSaleStatus.AWAITING_HANDOVER);
        void queryClient.invalidateQueries({ queryKey: filmLinkQueryKeys.consignmentPrivate.all });
        void queryClient.invalidateQueries({ queryKey: filmLinkQueryKeys.marketplace.all });
      } else if (payment.status === 'PENDING' && payment.paymentUrl) {
        setResumeSaleId(purchase.saleId);
        setResumeTxCode(purchase.transactionCode);
        setResumePaymentUrl(payment.paymentUrl);
      } else {
        setPaymentCheckError(
          `Giao dịch ${payment.transactionCode} hiện đang ở trạng thái ${payment.status}.`,
        );
      }
    },
    onError: (error) => {
      setCheckingSaleId(null);
      setPaymentCheckError(
        mapConsignmentApiError(error, 'Không thể kiểm tra trạng thái giao dịch VNPay.'),
      );
    },
  });

  return (
    <VStack gap="md">
      <FilterChipGroup
        testIDPrefix="marketplace.mine.section"
        label="Phân mục quản lý ký gửi"
        options={sectionFilterOptions}
        value={sectionFilter}
        onChange={setSectionFilter}
        scrollable
      />

      {sectionFilter === 'all' ? (
        <PayoutAccountCard highlighted={payoutHighlightNonce > 0} />
      ) : null}

      {sectionFilter === 'all' || sectionFilter === 'offers' ? (
        <PendingOffersReviewCard
          onGoToItems={() => setSectionFilter('items')}
          onConfigurePayout={handleConfigurePayout}
        />
      ) : null}

      {sectionFilter === 'all' || sectionFilter === 'bookings' ? <SellerBookingsLiveCard /> : null}
      {sectionFilter === 'all' || sectionFilter === 'items' ? (
        <SellerItemsLiveCard onConfigurePayout={handleConfigurePayout} />
      ) : null}
      {sectionFilter === 'all' || sectionFilter === 'sales' ? <SellerSalesAndPayoutsCard /> : null}
      {sectionFilter === 'all' || sectionFilter === 'purchases' ? (
        <>
          <BuyerSalesLiveCard />
          <LocalReceiptsCard
            bookings={bookings}
            purchases={purchases}
            isHistoryLoaded={isHistoryLoaded}
            checkingSaleId={checkingSaleId}
            paymentCheckError={paymentCheckError}
            onCheckPayment={(purchase) => {
              setCheckingSaleId(purchase.saleId);
              checkPaymentMutation.mutate(purchase);
            }}
          />
        </>
      ) : null}

      <VnpayCheckoutModal
        visible={resumePaymentUrl !== null}
        paymentUrl={resumePaymentUrl}
        title="Tiếp tục thanh toán ký gửi VNPay"
        onVerifyReturn={verifyVnpayReturn}
        onCompleted={async (result) => {
          if (result.success && resumeSaleId !== null) {
            await onUpdatePurchaseStatus(resumeSaleId, ConsignmentSaleStatus.AWAITING_HANDOVER);
            void queryClient.invalidateQueries({
              queryKey: filmLinkQueryKeys.consignmentPrivate.all,
            });
            void queryClient.invalidateQueries({ queryKey: filmLinkQueryKeys.marketplace.all });
          }
        }}
        onRefreshStatus={async () => {
          if (!resumeTxCode || resumeSaleId === null) {
            return;
          }
          const payment = await fetchPaymentByCode(resumeTxCode);
          if (payment.status === 'SUCCEEDED') {
            await onUpdatePurchaseStatus(resumeSaleId, ConsignmentSaleStatus.AWAITING_HANDOVER);
          }
        }}
        onClose={() => {
          setResumePaymentUrl(null);
          setResumeSaleId(null);
          setResumeTxCode(null);
        }}
      />
    </VStack>
  );
}
