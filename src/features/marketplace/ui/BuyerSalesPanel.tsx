import { router } from 'expo-router';
import { useState } from 'react';
import type { BuyerSaleResponse } from '@/shared/api';
import { CONSIGNMENT_PAYMENT_METHOD_LABELS, type ConsignmentPaymentMethod } from '@/shared/domain';
import { formatDateTimeVn, formatVnd } from '@/shared/lib';
import { Alert, Badge, Button, Card, HStack, Text, VStack } from '@/shared/ui';
import { getSaleStatusLabel, mapConsignmentApiError } from '../model/marketplace';
import { useBuyerSalesQueries } from '../queries/useConsignmentMineQueries';
import { getBuyerSaleTone, LiveListSection } from './ConsignmentLiveListParts';

function BuyerSaleRow({
  sale,
  isSelected,
  onToggle,
}: {
  readonly sale: BuyerSaleResponse;
  readonly isSelected: boolean;
  readonly onToggle: () => void;
}) {
  const title = sale.listingTitle ?? sale.listing?.title ?? 'Thiết bị analog';
  const labLabel = sale.labName ?? `Lab #${sale.filmLabId ?? '—'}`;
  return (
    <Card tone="muted">
      <VStack gap="xs">
        <HStack justify="between" align="center" gap="xs" className="flex-wrap">
          <Text variant="secondary">#{sale.saleCode}</Text>
          <Badge label={getSaleStatusLabel(sale.status)} tone={getBuyerSaleTone(sale.status)} />
        </HStack>
        <Text variant="caption">{title}</Text>
        <Text variant="caption" tone="brand">
          {formatVnd(sale.totalVnd)} · {labLabel}
        </Text>
        <Button
          testID={`marketplace.mine.buyer-sale-btn.${sale.id}`}
          label={isSelected ? 'Đang xem' : 'Chi tiết đơn mua'}
          size="sm"
          variant="outline"
          onPress={onToggle}
        />
      </VStack>
    </Card>
  );
}

function BuyerSaleDetailCard({ detail }: { readonly detail: BuyerSaleResponse | undefined }) {
  if (!detail) {
    return null;
  }
  const paymentMethodLabel =
    CONSIGNMENT_PAYMENT_METHOD_LABELS[detail.paymentMethod as ConsignmentPaymentMethod] ??
    detail.paymentMethod;
  return (
    <Card testID="marketplace.mine.buyer-sale-detail" tone="muted">
      <VStack gap="xs">
        <Text variant="secondary">Chi tiết đơn #{detail.saleCode}</Text>
        <Text variant="caption" tone="muted">
          Hạn thanh toán: {formatDateTimeVn(detail.paymentDueAt)} · Phương thức:{' '}
          {paymentMethodLabel}
        </Text>
        {detail.cancellationReason ? (
          <Alert
            testID="marketplace.mine.buyer-sale-cancel-reason"
            tone="warning"
            message={`Lý do hủy: ${detail.cancellationReason}`}
          />
        ) : null}
        {detail.listingId ? (
          <Button
            testID="marketplace.mine.buyer-sale-open-listing"
            label="Mở tin đăng"
            size="sm"
            variant="ghost"
            onPress={() =>
              router.push({
                pathname: '/marketplace/[listingId]',
                params: { listingId: String(detail.listingId) },
              })
            }
          />
        ) : null}
      </VStack>
    </Card>
  );
}

export function BuyerSalesLiveCard() {
  const [page, setPage] = useState(0);
  const [selectedSaleId, setSelectedSaleId] = useState<number | null>(null);
  const { buyerSalesQuery, detailQuery } = useBuyerSalesQueries(page, selectedSaleId);

  const sales = buyerSalesQuery.data?.content ?? [];
  const showEmpty = !buyerSalesQuery.isPending && !buyerSalesQuery.isError && sales.length === 0;

  return (
    <Card testID="marketplace.mine.buyer-sales-card">
      <VStack gap="sm">
        <Text variant="heading">Đơn mua thiết bị trên hệ thống</Text>
        <LiveListSection
          isPending={buyerSalesQuery.isPending}
          isError={buyerSalesQuery.isError}
          isEmpty={showEmpty}
          loadingText="Đang tải đơn mua thiết bị..."
          errorAlert={
            <Alert
              testID="marketplace.mine.buyer-sales-error"
              tone="danger"
              message={mapConsignmentApiError(buyerSalesQuery.error, 'Không thể tải đơn mua.')}
            />
          }
          emptyNode={
            <Text testID="marketplace.mine.buyer-sales-empty" variant="caption" tone="muted">
              Bạn chưa đặt mua thiết bị ký gửi nào.
            </Text>
          }
          paginationTestIdPrefix="marketplace.mine.buyer-sales-page"
          page={page}
          totalPages={buyerSalesQuery.data?.totalPages ?? 0}
          onChangePage={setPage}
        >
          {sales.map((sale) => (
            <BuyerSaleRow
              key={`buyer-sale-${sale.id}`}
              sale={sale}
              isSelected={selectedSaleId === sale.id}
              onToggle={() => setSelectedSaleId(selectedSaleId === sale.id ? null : sale.id)}
            />
          ))}
        </LiveListSection>

        {selectedSaleId !== null ? <BuyerSaleDetailCard detail={detailQuery.data} /> : null}
      </VStack>
    </Card>
  );
}
