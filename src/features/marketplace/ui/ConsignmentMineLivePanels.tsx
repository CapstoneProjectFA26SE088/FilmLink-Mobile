import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { router } from 'expo-router';
import { useState } from 'react';
import {
  acceptConsignmentOffer,
  type BuyerSaleResponse,
  type ConditionReportResponse,
  type ConsignmentItemDetailResponse,
  type ConsignmentItemOverviewResponse,
  fetchBuyerConsignmentSaleDetail,
  fetchBuyerConsignmentSales,
  fetchMyPayouts,
  fetchSellerConsignmentBookings,
  fetchSellerConsignmentItemDetail,
  fetchSellerConsignmentItems,
  fetchSellerConsignmentSales,
  filmLinkQueryKeys,
  type PayoutResponse,
  type PendingOfferResponse,
  type PriceOfferResponse,
  type SellerBookingSummaryResponse,
  type SellerSaleSummaryResponse,
} from '@/shared/api';
import { ConsignmentItemStatus, ConsignmentSaleStatus } from '@/shared/domain';
import { formatDateTimeVn, formatVnd } from '@/shared/lib';
import { Alert, Badge, Button, Card, HStack, MediaImage, Text, VStack } from '@/shared/ui';
import {
  formatConsignmentSlotRange,
  getBookingStatusLabel,
  getCheckCodeLabel,
  getCheckResultLabel,
  getConditionConclusionLabel,
  getConditionGradeLabel,
  getConsignmentItemStatusLabel,
  getItemTypeLabel,
  getSaleStatusLabel,
  mapConsignmentApiError,
} from '../model/marketplace';

function getItemStatusTone(status: ConsignmentItemStatus): 'warning' | 'success' | 'info' {
  if (status === ConsignmentItemStatus.AWAITING_SELLER_CONFIRMATION) {
    return 'warning';
  }
  if (status === ConsignmentItemStatus.SOLD) {
    return 'success';
  }
  return 'info';
}

function getBuyerSaleTone(status: ConsignmentSaleStatus): 'success' | 'info' {
  if (
    status === ConsignmentSaleStatus.COMPLETED ||
    status === ConsignmentSaleStatus.AWAITING_HANDOVER
  ) {
    return 'success';
  }
  return 'info';
}

function SellerOfferBox({
  offer,
  isPending,
  onAccept,
}: {
  readonly offer: PendingOfferResponse | PriceOfferResponse | null;
  readonly isPending: boolean;
  readonly onAccept: (offerId: number) => void;
}) {
  if (!offer) {
    return null;
  }
  return (
    <Card>
      <VStack gap="xs">
        <Text variant="secondary" tone="brand">
          Đề xuất giá #{offer.id}: {formatVnd(offer.priceVnd)}
        </Text>
        <Text variant="caption">{offer.justification}</Text>
        <Text variant="caption" tone="muted">
          Hạn phản hồi: {formatDateTimeVn(offer.responseDueAt)}
        </Text>
        <Button
          testID="marketplace.mine.item-accept-offer"
          label={isPending ? 'Đang xác nhận...' : 'Chấp nhận đề xuất giá'}
          size="sm"
          disabled={isPending}
          onPress={() => onAccept(offer.id)}
        />
      </VStack>
    </Card>
  );
}

function SellerConditionReportSummary({
  report,
  itemName,
}: {
  readonly report: ConditionReportResponse | null;
  readonly itemName: string;
}) {
  if (!report) {
    return (
      <Text variant="caption" tone="muted">
        Chưa có biên bản kiểm định tại Lab.
      </Text>
    );
  }
  const previewUri = report.photos[0]?.downloadUrl ?? null;
  return (
    <VStack gap="xs">
      <Text variant="caption">Kiểm định: {getConditionConclusionLabel(report.conclusion)}</Text>
      {report.declineReason ? (
        <Alert
          testID="marketplace.mine.item-decline-reason"
          tone="warning"
          message={report.declineReason}
        />
      ) : null}
      {report.checks.slice(0, 6).map((check) => (
        <Text key={check.checkCode} variant="caption" tone="muted">
          • {getCheckCodeLabel(check.checkCode)}: {getCheckResultLabel(check.result)}
        </Text>
      ))}
      {previewUri ? (
        <MediaImage
          uri={previewUri}
          accessibilityLabel={itemName}
          className="h-36 w-full rounded-lg"
        />
      ) : null}
    </VStack>
  );
}

function SellerItemDetailBody({
  detail,
  isAcceptPending,
  acceptError,
  acceptedMsg,
  onAcceptOffer,
}: {
  readonly detail: ConsignmentItemDetailResponse;
  readonly isAcceptPending: boolean;
  readonly acceptError: string | null;
  readonly acceptedMsg: string | null;
  readonly onAcceptOffer: (offerId: number) => void;
}) {
  const pendingOffer =
    detail.offers.find((offer) => offer.status === 'PENDING') ?? detail.item.pendingOffer ?? null;
  const labLabel = detail.item.labName ?? `Lab #${detail.item.filmLabId ?? '—'}`;
  return (
    <VStack gap="xs">
      <Text variant="caption" tone="muted">
        {getItemTypeLabel(detail.item.itemType)} · {getConditionGradeLabel(detail.item.grade)} ·{' '}
        {labLabel}
      </Text>
      {detail.sellerDescription ? (
        <Text variant="caption" tone="secondary">
          Mô tả của bạn: {detail.sellerDescription}
        </Text>
      ) : null}
      <SellerOfferBox offer={pendingOffer} isPending={isAcceptPending} onAccept={onAcceptOffer} />
      {acceptError ? (
        <Alert testID="marketplace.mine.item-accept-error" tone="danger" message={acceptError} />
      ) : null}
      {acceptedMsg ? (
        <Alert testID="marketplace.mine.item-accept-success" tone="success" message={acceptedMsg} />
      ) : null}
      <SellerConditionReportSummary
        report={detail.conditionReport}
        itemName={detail.item.itemName}
      />
    </VStack>
  );
}

function SellerItemDetailPanel({
  itemId,
  onClose,
}: {
  readonly itemId: number;
  readonly onClose: () => void;
}) {
  const queryClient = useQueryClient();
  const [acceptError, setAcceptError] = useState<string | null>(null);
  const [acceptedMsg, setAcceptedMsg] = useState<string | null>(null);

  const detailQuery = useQuery({
    queryKey: filmLinkQueryKeys.consignmentPrivate.itemDetail(itemId),
    queryFn: () => fetchSellerConsignmentItemDetail(itemId),
  });

  const acceptMutation = useMutation({
    mutationFn: (offerId: number) => acceptConsignmentOffer(offerId),
    onSuccess: (offer) => {
      setAcceptError(null);
      setAcceptedMsg(
        `Đã chốt giá ${formatVnd(offer.agreedPriceVnd ?? offer.priceVnd)} · ${offer.itemStatus ?? 'READY_TO_LIST'}.`,
      );
      void queryClient.invalidateQueries({ queryKey: filmLinkQueryKeys.consignmentPrivate.all });
      void queryClient.invalidateQueries({ queryKey: filmLinkQueryKeys.marketplace.all });
    },
    onError: (error) => {
      setAcceptError(mapConsignmentApiError(error, 'Không thể chấp nhận đề xuất giá.'));
    },
  });

  const title = detailQuery.data?.item.itemName ?? `Chi tiết thiết bị #${itemId}`;

  return (
    <Card testID="marketplace.mine.item-detail" tone="muted">
      <VStack gap="sm">
        <HStack justify="between" align="center" gap="xs">
          <Text variant="secondary">{title}</Text>
          <Button
            testID="marketplace.mine.item-detail-close"
            label="Đóng"
            size="sm"
            variant="ghost"
            onPress={onClose}
          />
        </HStack>

        {detailQuery.isPending ? (
          <Text variant="caption" tone="muted">
            Đang tải biên bản kiểm định và đề xuất giá...
          </Text>
        ) : null}
        {detailQuery.isError ? (
          <Alert
            testID="marketplace.mine.item-detail-error"
            tone="danger"
            message={mapConsignmentApiError(detailQuery.error, 'Không thể tải chi tiết thiết bị.')}
          />
        ) : null}
        {detailQuery.data ? (
          <SellerItemDetailBody
            detail={detailQuery.data}
            isAcceptPending={acceptMutation.isPending}
            acceptError={acceptError}
            acceptedMsg={acceptedMsg}
            onAcceptOffer={(offerId) => acceptMutation.mutate(offerId)}
          />
        ) : null}
      </VStack>
    </Card>
  );
}

function SellerBookingRow({ booking }: { readonly booking: SellerBookingSummaryResponse }) {
  return (
    <Card tone="muted">
      <VStack gap="xs">
        <HStack justify="between" align="center" gap="xs" className="flex-wrap">
          <Text variant="secondary">#{booking.bookingCode}</Text>
          <Badge label={getBookingStatusLabel(booking.status)} tone="info" />
        </HStack>
        <Text variant="caption">
          {booking.labName} · {booking.itemCount} thiết bị
        </Text>
        <Text variant="caption" tone="muted">
          {formatConsignmentSlotRange(booking.slotStartAt, booking.slotEndAt)} ·{' '}
          {formatDateTimeVn(booking.slotStartAt)}
        </Text>
      </VStack>
    </Card>
  );
}

function SellerItemRow({
  item,
  isSelected,
  onToggle,
}: {
  readonly item: ConsignmentItemOverviewResponse;
  readonly isSelected: boolean;
  readonly onToggle: () => void;
}) {
  const labLabel = item.labName ?? `Lab #${item.filmLabId ?? '—'}`;
  const priceLabel = formatVnd(item.agreedPriceVnd ?? item.desiredPriceVnd);
  return (
    <Card tone="muted">
      <VStack gap="xs">
        <HStack justify="between" align="center" gap="xs" className="flex-wrap">
          <Text variant="secondary">{item.itemName}</Text>
          <Badge
            label={getConsignmentItemStatusLabel(item.status)}
            tone={getItemStatusTone(item.status)}
          />
        </HStack>
        <Text variant="caption" tone="muted">
          {labLabel} · Giá: {priceLabel}
        </Text>
        {item.pendingOffer ? (
          <Text variant="caption" tone="brand">
            Có đề xuất giá #{item.pendingOffer.id}: {formatVnd(item.pendingOffer.priceVnd)}
          </Text>
        ) : null}
        <Button
          testID={`marketplace.mine.item-detail-btn.${item.id}`}
          label={isSelected ? 'Đang xem chi tiết' : 'Xem kiểm định & đề xuất'}
          size="sm"
          variant="outline"
          onPress={onToggle}
        />
      </VStack>
    </Card>
  );
}

function SellerSaleRow({ sale }: { readonly sale: SellerSaleSummaryResponse }) {
  return (
    <Card tone="muted">
      <VStack gap="xs">
        <HStack justify="between" align="center" gap="xs" className="flex-wrap">
          <Text variant="secondary">#{sale.saleCode}</Text>
          <Badge label={getSaleStatusLabel(sale.status)} tone="success" />
        </HStack>
        <Text variant="caption">{sale.itemName}</Text>
        <Text variant="caption" tone="brand">
          Thực nhận: {formatVnd(sale.sellerPayoutVnd)} (Giá bán {formatVnd(sale.itemPriceVnd)})
        </Text>
        <Text variant="caption" tone="muted">
          Chi trả: {sale.payoutStatus ?? 'Đang chờ đối soát 7 ngày'}
        </Text>
      </VStack>
    </Card>
  );
}

function PayoutRow({ payout }: { readonly payout: PayoutResponse }) {
  return (
    <Card tone="muted">
      <VStack gap="xs">
        <HStack justify="between" align="center" gap="xs">
          <Text variant="secondary">#{payout.payoutCode}</Text>
          <Badge label={payout.status} tone={payout.status === 'PAID' ? 'success' : 'info'} />
        </HStack>
        <Text variant="caption" tone="brand">
          {formatVnd(payout.amountVnd)}
        </Text>
        <Text variant="caption" tone="muted">
          {payout.bankName ?? 'Ngân hàng'} · {formatDateTimeVn(payout.paidAt ?? payout.createdAt)}
        </Text>
      </VStack>
    </Card>
  );
}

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
  return (
    <Card testID="marketplace.mine.buyer-sale-detail" tone="muted">
      <VStack gap="xs">
        <Text variant="secondary">Chi tiết đơn #{detail.saleCode}</Text>
        <Text variant="caption" tone="muted">
          Hạn thanh toán: {formatDateTimeVn(detail.paymentDueAt)} · Phương thức:{' '}
          {detail.paymentMethod}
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

export function SellerBookingsLiveCard() {
  const bookingsQuery = useQuery({
    queryKey: filmLinkQueryKeys.consignmentPrivate.bookings({ page: 0, size: 20 }),
    queryFn: () => fetchSellerConsignmentBookings({ page: 0, size: 20 }),
  });

  const bookings = bookingsQuery.data?.content ?? [];
  const showEmpty = !bookingsQuery.isPending && !bookingsQuery.isError && bookings.length === 0;

  return (
    <Card testID="marketplace.mine.bookings-card">
      <VStack gap="sm">
        <Text variant="heading">Lịch hẹn ký gửi trên hệ thống</Text>
        {bookingsQuery.isPending ? (
          <Text variant="caption" tone="muted">
            Đang tải danh sách lịch hẹn...
          </Text>
        ) : null}
        {bookingsQuery.isError ? (
          <Alert
            testID="marketplace.mine.bookings-error"
            tone="danger"
            message={mapConsignmentApiError(bookingsQuery.error, 'Không thể tải lịch hẹn ký gửi.')}
          />
        ) : null}
        {showEmpty ? (
          <Text testID="marketplace.mine.bookings-empty" variant="caption" tone="muted">
            Bạn chưa có lịch hẹn ký gửi nào trên hệ thống.
          </Text>
        ) : null}
        {bookings.length > 0 ? (
          <VStack gap="xs">
            {bookings.map((booking) => (
              <SellerBookingRow key={`srv-booking-${booking.id}`} booking={booking} />
            ))}
          </VStack>
        ) : null}
      </VStack>
    </Card>
  );
}

export function SellerItemsLiveCard() {
  const [selectedItemId, setSelectedItemId] = useState<number | null>(null);
  const itemsQuery = useQuery({
    queryKey: filmLinkQueryKeys.consignmentPrivate.items({ page: 0, size: 20 }),
    queryFn: () => fetchSellerConsignmentItems({ page: 0, size: 20 }),
  });

  const items = itemsQuery.data?.content ?? [];
  const showEmpty = !itemsQuery.isPending && !itemsQuery.isError && items.length === 0;

  return (
    <Card testID="marketplace.mine.items-card">
      <VStack gap="sm">
        <Text variant="heading">Thiết bị ký gửi của bạn</Text>
        {itemsQuery.isPending ? (
          <Text variant="caption" tone="muted">
            Đang tải danh sách thiết bị...
          </Text>
        ) : null}
        {itemsQuery.isError ? (
          <Alert
            testID="marketplace.mine.items-error"
            tone="danger"
            message={mapConsignmentApiError(itemsQuery.error, 'Không thể tải thiết bị ký gửi.')}
          />
        ) : null}
        {showEmpty ? (
          <Text testID="marketplace.mine.items-empty" variant="caption" tone="muted">
            Chưa có thiết bị ký gửi nào được ghi nhận.
          </Text>
        ) : null}
        {items.length > 0 ? (
          <VStack gap="xs">
            {items.map((item) => (
              <SellerItemRow
                key={`srv-item-${item.id}`}
                item={item}
                isSelected={selectedItemId === item.id}
                onToggle={() => setSelectedItemId(selectedItemId === item.id ? null : item.id)}
              />
            ))}
          </VStack>
        ) : null}

        {selectedItemId !== null ? (
          <SellerItemDetailPanel itemId={selectedItemId} onClose={() => setSelectedItemId(null)} />
        ) : null}
      </VStack>
    </Card>
  );
}

export function SellerSalesAndPayoutsCard() {
  const salesQuery = useQuery({
    queryKey: filmLinkQueryKeys.consignmentPrivate.sales({ page: 0, size: 20 }),
    queryFn: () => fetchSellerConsignmentSales({ page: 0, size: 20 }),
  });
  const payoutsQuery = useQuery({
    queryKey: filmLinkQueryKeys.payouts.mine({ page: 0, size: 20 }),
    queryFn: () => fetchMyPayouts({ page: 0, size: 20 }),
  });

  const sales = salesQuery.data?.content ?? [];
  const payouts = payoutsQuery.data?.content ?? [];
  const showSalesEmpty = !salesQuery.isPending && !salesQuery.isError && sales.length === 0;
  const showPayoutsEmpty = !payoutsQuery.isPending && !payoutsQuery.isError && payouts.length === 0;

  return (
    <Card testID="marketplace.mine.sales-card">
      <VStack gap="sm">
        <Text variant="heading">Doanh số &amp; Đợt chi trả</Text>
        {salesQuery.isPending ? (
          <Text variant="caption" tone="muted">
            Đang tải doanh số bán hàng...
          </Text>
        ) : null}
        {salesQuery.isError ? (
          <Alert
            testID="marketplace.mine.sales-error"
            tone="danger"
            message={mapConsignmentApiError(salesQuery.error, 'Không thể tải doanh số ký gửi.')}
          />
        ) : null}
        {showSalesEmpty ? (
          <Text testID="marketplace.mine.sales-empty" variant="caption" tone="muted">
            Chưa có giao dịch bán thiết bị nào hoàn tất.
          </Text>
        ) : null}
        {sales.length > 0 ? (
          <VStack gap="xs">
            {sales.map((sale) => (
              <SellerSaleRow key={`srv-sale-${sale.id}`} sale={sale} />
            ))}
          </VStack>
        ) : null}

        <Text variant="secondary">Đợt chi trả vào ngân hàng ({payouts.length})</Text>
        {payoutsQuery.isPending ? (
          <Text variant="caption" tone="muted">
            Đang tải lịch sử chi trả...
          </Text>
        ) : null}
        {payoutsQuery.isError ? (
          <Alert
            testID="marketplace.mine.payouts-error"
            tone="warning"
            message={mapConsignmentApiError(payoutsQuery.error, 'Không thể tải đợt chi trả.')}
          />
        ) : null}
        {showPayoutsEmpty ? (
          <Text testID="marketplace.mine.payouts-empty" variant="caption" tone="muted">
            Chưa có đợt chi trả nào.
          </Text>
        ) : null}
        {payouts.length > 0 ? (
          <VStack gap="xs">
            {payouts.map((payout) => (
              <PayoutRow key={`payout-${payout.id}`} payout={payout} />
            ))}
          </VStack>
        ) : null}
      </VStack>
    </Card>
  );
}

export function BuyerSalesLiveCard() {
  const [selectedSaleId, setSelectedSaleId] = useState<number | null>(null);
  const buyerSalesQuery = useQuery({
    queryKey: filmLinkQueryKeys.consignmentPrivate.buyerSales({ page: 0, size: 20 }),
    queryFn: () => fetchBuyerConsignmentSales({ page: 0, size: 20 }),
  });
  const detailQuery = useQuery({
    queryKey: filmLinkQueryKeys.consignmentPrivate.buyerSaleDetail(selectedSaleId ?? 0),
    queryFn: () => fetchBuyerConsignmentSaleDetail(selectedSaleId ?? 0),
    enabled: selectedSaleId !== null && selectedSaleId > 0,
  });

  const sales = buyerSalesQuery.data?.content ?? [];
  const showEmpty = !buyerSalesQuery.isPending && !buyerSalesQuery.isError && sales.length === 0;

  return (
    <Card testID="marketplace.mine.buyer-sales-card">
      <VStack gap="sm">
        <Text variant="heading">Đơn mua thiết bị trên hệ thống</Text>
        {buyerSalesQuery.isPending ? (
          <Text variant="caption" tone="muted">
            Đang tải đơn mua thiết bị...
          </Text>
        ) : null}
        {buyerSalesQuery.isError ? (
          <Alert
            testID="marketplace.mine.buyer-sales-error"
            tone="danger"
            message={mapConsignmentApiError(buyerSalesQuery.error, 'Không thể tải đơn mua.')}
          />
        ) : null}
        {showEmpty ? (
          <Text testID="marketplace.mine.buyer-sales-empty" variant="caption" tone="muted">
            Bạn chưa đặt mua thiết bị ký gửi nào.
          </Text>
        ) : null}
        {sales.length > 0 ? (
          <VStack gap="xs">
            {sales.map((sale) => (
              <BuyerSaleRow
                key={`buyer-sale-${sale.id}`}
                sale={sale}
                isSelected={selectedSaleId === sale.id}
                onToggle={() => setSelectedSaleId(selectedSaleId === sale.id ? null : sale.id)}
              />
            ))}
          </VStack>
        ) : null}

        {selectedSaleId !== null ? <BuyerSaleDetailCard detail={detailQuery.data} /> : null}
      </VStack>
    </Card>
  );
}
