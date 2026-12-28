import { router } from 'expo-router';
import { useState } from 'react';
import type { BuyerSaleResponse } from '@/shared/api';
import {
  CONSIGNMENT_PAYMENT_METHOD_LABELS,
  type ConsignmentPaymentMethod,
  ConsignmentSaleStatus,
} from '@/shared/domain';
import { formatDateTimeVn, formatVnd } from '@/shared/lib';
import { Alert, Badge, Button, Card, HStack, Text, VStack } from '@/shared/ui';
import { getSaleStatusLabel, mapConsignmentApiError } from '../model/marketplace';
import {
  useBuyerSalesQueries,
  useCancelBuyerConsignmentSaleMutation,
} from '../queries/useConsignmentMineQueries';
import { BuyerReturnRequestModal } from './BuyerReturnRequestModal';
import { ConsignmentCancelAction } from './ConsignmentCancelAction';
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

function BuyerSaleDetailCard({
  detail,
  cancelPending,
  cancelError,
  onCancel,
  onOpenReturn,
}: {
  readonly detail: BuyerSaleResponse | undefined;
  readonly cancelPending: boolean;
  readonly cancelError: string | null;
  readonly onCancel: (saleId: number, reason?: string) => void;
  readonly onOpenReturn: (sale: BuyerSaleResponse) => void;
}) {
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
        {detail.status === ConsignmentSaleStatus.AWAITING_HANDOVER ? (
          <ConsignmentCancelAction
            testIDPrefix={`marketplace.mine.buyer-sale-cancel.${detail.id}`}
            triggerLabel="Hủy đơn mua"
            confirmTitle="Xác nhận hủy đơn mua ký gửi?"
            confirmDescription="Đơn đang chờ bàn giao. Nếu đã thanh toán VNPay, hệ thống sẽ hoàn tiền theo chính sách."
            confirmLabel="Xác nhận hủy"
            isPending={cancelPending}
            errorMessage={cancelError}
            onConfirm={(reason) => onCancel(detail.id, reason)}
          />
        ) : null}
        {detail.status === ConsignmentSaleStatus.COMPLETED ? (
          <Button
            testID="marketplace.mine.buyer-sale.return-open"
            label="Yêu cầu trả hàng (7 ngày)"
            size="sm"
            variant="outline"
            onPress={() => onOpenReturn(detail)}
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
  const [cancelNotice, setCancelNotice] = useState<string | null>(null);
  const [returnTarget, setReturnTarget] = useState<BuyerSaleResponse | null>(null);
  const [returnNotice, setReturnNotice] = useState<string | null>(null);
  const { buyerSalesQuery, detailQuery } = useBuyerSalesQueries(page, selectedSaleId);
  const cancelMutation = useCancelBuyerConsignmentSaleMutation();

  const sales = buyerSalesQuery.data?.content ?? [];
  const showEmpty = !buyerSalesQuery.isPending && !buyerSalesQuery.isError && sales.length === 0;
  const cancelErrorMessage = cancelMutation.isError
    ? mapConsignmentApiError(cancelMutation.error, 'Không thể hủy đơn mua ký gửi.')
    : null;

  return (
    <Card testID="marketplace.mine.buyer-sales-card">
      <VStack gap="sm">
        <Text variant="heading">Đơn mua thiết bị trên hệ thống</Text>
        {cancelNotice ? (
          <Alert
            testID="marketplace.mine.buyer-sales-notice"
            tone="success"
            message={cancelNotice}
          />
        ) : null}
        {returnNotice ? (
          <Alert
            testID="marketplace.mine.buyer-sale.return-success"
            tone="success"
            message={returnNotice}
          />
        ) : null}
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

        {selectedSaleId !== null ? (
          <BuyerSaleDetailCard
            detail={detailQuery.data}
            cancelPending={
              cancelMutation.isPending && cancelMutation.variables?.saleId === selectedSaleId
            }
            cancelError={
              cancelMutation.variables?.saleId === selectedSaleId ? cancelErrorMessage : null
            }
            onCancel={(saleId, reason) => {
              setCancelNotice(null);
              cancelMutation.mutate(
                { saleId, reason },
                {
                  onSuccess: (updated) => {
                    setCancelNotice(`Đã hủy đơn mua #${updated.saleCode}.`);
                  },
                },
              );
            }}
            onOpenReturn={(sale) => {
              setReturnNotice(null);
              setReturnTarget(sale);
            }}
          />
        ) : null}
        <BuyerReturnRequestModal
          visible={returnTarget !== null}
          saleId={returnTarget?.id ?? null}
          saleCode={returnTarget?.saleCode ?? ''}
          onClose={() => setReturnTarget(null)}
          onSubmitted={(result) => {
            setReturnTarget(null);
            setReturnNotice(
              `Đã gửi yêu cầu trả hàng cho đơn #${result.saleCode}. Phòng Lab sẽ xem xét và phản hồi.`,
            );
          }}
        />
      </VStack>
    </Card>
  );
}
