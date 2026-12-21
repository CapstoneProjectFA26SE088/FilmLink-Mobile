import { useState } from 'react';
import type { PayoutResponse, SellerSaleSummaryResponse } from '@/shared/api';
import { PAYOUT_STATUS_LABELS } from '@/shared/domain';
import { formatDateTimeVn, formatVnd, openSafeExternalUrl } from '@/shared/lib';
import { Alert, Badge, Button, Card, HStack, Text, VStack } from '@/shared/ui';
import { getSaleStatusLabel, mapConsignmentApiError } from '../model/marketplace';
import { useSellerSalesAndPayoutsQueries } from '../queries/useConsignmentMineQueries';
import { LiveListSection } from './ConsignmentLiveListParts';

function SellerSaleRow({ sale }: { readonly sale: SellerSaleSummaryResponse }) {
  const payoutLabel = sale.payoutStatus
    ? (PAYOUT_STATUS_LABELS[sale.payoutStatus] ?? sale.payoutStatus)
    : 'Đang chờ đối soát 7 ngày';
  return (
    <Card tone="muted">
      <VStack gap="xs">
        <HStack justify="between" align="center" gap="xs" className="flex-wrap">
          <Text variant="secondary">#{sale.saleCode}</Text>
          <Badge label={getSaleStatusLabel(sale.status)} tone="success" />
        </HStack>
        <Text variant="caption">{sale.itemName ?? 'Thiết bị ký gửi'}</Text>
        <Text variant="caption" tone="brand">
          Thực nhận: {formatVnd(sale.sellerPayoutVnd)} (Giá bán {formatVnd(sale.itemPriceVnd)})
        </Text>
        <Text variant="caption" tone="muted">
          Phí ký gửi: {formatVnd(sale.consignmentFeeVnd)} · Hoa hồng:{' '}
          {formatVnd(sale.commissionVnd)}
        </Text>
        <Text variant="caption" tone="muted">
          Chi trả: {payoutLabel}
        </Text>
      </VStack>
    </Card>
  );
}

function PayoutRow({ payout }: { readonly payout: PayoutResponse }) {
  const [receiptError, setReceiptError] = useState<string | null>(null);
  const statusLabel = PAYOUT_STATUS_LABELS[payout.status] ?? payout.status;
  const receiptUrl = payout.status === 'PAID' ? payout.receiptUrl : null;
  const handleOpenReceipt = () => {
    if (!receiptUrl) {
      return;
    }
    void openSafeExternalUrl(receiptUrl).then((opened) => {
      if (!opened) {
        setReceiptError('Liên kết biên lai không hợp lệ hoặc không thể mở trên thiết bị.');
      } else {
        setReceiptError(null);
      }
    });
  };
  return (
    <Card tone="muted">
      <VStack gap="xs">
        <HStack justify="between" align="center" gap="xs">
          <Text variant="secondary">#{payout.payoutCode}</Text>
          <Badge label={statusLabel} tone={payout.status === 'PAID' ? 'success' : 'info'} />
        </HStack>
        <Text variant="caption" tone="brand">
          {formatVnd(payout.amountVnd)}
        </Text>
        <Text variant="caption" tone="muted">
          {payout.bankName ?? 'Ngân hàng'} · {formatDateTimeVn(payout.paidAt ?? payout.createdAt)}
        </Text>
        {receiptUrl ? (
          <Button
            testID={`marketplace.mine.payout-receipt.${payout.id}`}
            label="Xem biên lai chi trả"
            size="sm"
            variant="outline"
            onPress={handleOpenReceipt}
          />
        ) : null}
        {receiptError ? (
          <Alert
            testID={`marketplace.mine.payout-receipt-error.${payout.id}`}
            tone="warning"
            message={receiptError}
          />
        ) : null}
      </VStack>
    </Card>
  );
}

export function SellerSalesAndPayoutsCard() {
  const [salesPage, setSalesPage] = useState(0);
  const [payoutsPage, setPayoutsPage] = useState(0);
  const { salesQuery, payoutsQuery } = useSellerSalesAndPayoutsQueries(salesPage, payoutsPage);

  const sales = salesQuery.data?.content ?? [];
  const payouts = payoutsQuery.data?.content ?? [];
  const showSalesEmpty = !salesQuery.isPending && !salesQuery.isError && sales.length === 0;
  const showPayoutsEmpty = !payoutsQuery.isPending && !payoutsQuery.isError && payouts.length === 0;

  return (
    <Card testID="marketplace.mine.sales-card">
      <VStack gap="sm">
        <Text variant="heading">Doanh số &amp; Đợt chi trả</Text>
        <LiveListSection
          isPending={salesQuery.isPending}
          isError={salesQuery.isError}
          isEmpty={showSalesEmpty}
          loadingText="Đang tải doanh số bán hàng..."
          errorAlert={
            <Alert
              testID="marketplace.mine.sales-error"
              tone="danger"
              message={mapConsignmentApiError(salesQuery.error, 'Không thể tải doanh số ký gửi.')}
            />
          }
          emptyNode={
            <Text testID="marketplace.mine.sales-empty" variant="caption" tone="muted">
              Chưa có giao dịch bán thiết bị nào hoàn tất.
            </Text>
          }
          paginationTestIdPrefix="marketplace.mine.sales-page"
          page={salesPage}
          totalPages={salesQuery.data?.totalPages ?? 0}
          onChangePage={setSalesPage}
        >
          {sales.map((sale) => (
            <SellerSaleRow key={`srv-sale-${sale.id}`} sale={sale} />
          ))}
        </LiveListSection>

        <Text variant="secondary">Đợt chi trả vào ngân hàng ({payouts.length})</Text>
        <LiveListSection
          isPending={payoutsQuery.isPending}
          isError={payoutsQuery.isError}
          isEmpty={showPayoutsEmpty}
          loadingText="Đang tải lịch sử chi trả..."
          errorAlert={
            <Alert
              testID="marketplace.mine.payouts-error"
              tone="warning"
              message={mapConsignmentApiError(payoutsQuery.error, 'Không thể tải đợt chi trả.')}
            />
          }
          emptyNode={
            <Text testID="marketplace.mine.payouts-empty" variant="caption" tone="muted">
              Chưa có đợt chi trả nào.
            </Text>
          }
          paginationTestIdPrefix="marketplace.mine.payouts-page"
          page={payoutsPage}
          totalPages={payoutsQuery.data?.totalPages ?? 0}
          onChangePage={setPayoutsPage}
        >
          {payouts.map((payout) => (
            <PayoutRow key={`payout-${payout.id}`} payout={payout} />
          ))}
        </LiveListSection>
      </VStack>
    </Card>
  );
}
