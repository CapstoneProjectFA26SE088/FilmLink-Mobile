import { useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { fetchPaymentByCode, filmLinkQueryKeys, verifyVnpayReturn } from '@/shared/api';
import { ConsignmentSaleStatus } from '@/shared/domain';
import type { SavedConsignmentBooking, SavedConsignmentPurchase } from '@/shared/lib';
import { FilterChipGroup, VStack } from '@/shared/ui';
import { VnpayCheckoutModal } from '@/shared/widgets';
import {
  CONSIGNMENT_MINE_SECTION_FILTERS,
  type ConsignmentMineSectionFilter,
  mapConsignmentApiError,
} from '../model/marketplace';
import { useCheckConsignmentPaymentByCodeMutation } from '../queries/useConsignmentMineQueries';
import { LocalReceiptsCard, PayoutAccountCard } from './ConsignmentMineCards';
import {
  BuyerSalesLiveCard,
  PendingOffersReviewCard,
  SellerBookingsLiveCard,
  SellerItemsLiveCard,
  SellerSalesAndPayoutsCard,
  usePendingConsignmentOffersQuery,
} from './ConsignmentMineLivePanels';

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
  const checkPaymentMutation = useCheckConsignmentPaymentByCodeMutation();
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

  const handleCheckPayment = async (purchase: SavedConsignmentPurchase) => {
    if (!purchase.transactionCode) {
      setCheckingSaleId(null);
      setPaymentCheckError('Không thể kiểm tra trạng thái giao dịch VNPay.');
      return;
    }
    setCheckingSaleId(purchase.saleId);
    try {
      const payment = await checkPaymentMutation.mutateAsync(purchase.transactionCode);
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
    } catch (error) {
      setCheckingSaleId(null);
      setPaymentCheckError(
        mapConsignmentApiError(error, 'Không thể kiểm tra trạng thái giao dịch VNPay.'),
      );
    }
  };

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
            onCheckPayment={(purchase) => void handleCheckPayment(purchase)}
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
