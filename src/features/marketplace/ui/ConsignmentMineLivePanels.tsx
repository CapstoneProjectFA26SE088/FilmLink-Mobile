import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { router } from 'expo-router';
import { type ReactNode, useRef, useState } from 'react';
import {
  acceptConsignmentOffer,
  type BuyerSaleResponse,
  type ConditionReportResponse,
  type ConsignmentItemDetailResponse,
  type ConsignmentItemOverviewResponse,
  counterConsignmentOffer,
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
  rejectConsignmentOffer,
  type SellerBookingSummaryResponse,
  type SellerSaleSummaryResponse,
} from '@/shared/api';
import {
  CONSIGNMENT_PAYMENT_METHOD_LABELS,
  type ConsignmentBookingStatus,
  ConsignmentItemStatus,
  type ConsignmentPaymentMethod,
  ConsignmentSaleStatus,
  PAYOUT_STATUS_LABELS,
  PriceOfferParty,
} from '@/shared/domain';
import { formatDateTimeVn, formatVnd, openSafeExternalUrl } from '@/shared/lib';
import {
  Alert,
  Badge,
  Button,
  Card,
  FilterChipGroup,
  HStack,
  type ImageLightboxItem,
  ImageLightboxModal,
  Input,
  MediaImage,
  Text,
  VStack,
} from '@/shared/ui';
import {
  CONSIGNMENT_BOOKING_STATUS_FILTERS,
  CONSIGNMENT_ITEM_STATUS_FILTERS,
  computeEstimatedOfferSplit,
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
  validateCounterOfferInput,
  validateRejectOfferReason,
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

function SellerCounterOfferForm({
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

function SellerRejectOfferForm({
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

function SellerOfferBox({
  offer,
  isAcceptPending,
  isCounterPending,
  isRejectPending,
  onAccept,
  onCounter,
  onReject,
}: {
  readonly offer: PendingOfferResponse | PriceOfferResponse | null;
  readonly isAcceptPending: boolean;
  readonly isCounterPending: boolean;
  readonly isRejectPending: boolean;
  readonly onAccept: (offerId: number) => void;
  readonly onCounter: (
    offerId: number,
    payload: { readonly priceVnd: number; readonly justification: string },
  ) => Promise<boolean>;
  readonly onReject: (offerId: number, reason?: string) => Promise<boolean>;
}) {
  const [activeMode, setActiveMode] = useState<'counter' | 'reject' | null>(null);

  if (!offer) {
    return null;
  }
  const split = computeEstimatedOfferSplit(offer.priceVnd);
  const isSellerOffer = offer.offeredByParty === PriceOfferParty.SELLER;
  const anyPending = isAcceptPending || isCounterPending || isRejectPending;

  return (
    <Card>
      <VStack gap="xs">
        <Text variant="secondary" tone="brand">
          Đề xuất giá #{offer.id} (Vòng {offer.roundNumber}/3): {formatVnd(offer.priceVnd)}
        </Text>
        <Text variant="caption">{offer.justification}</Text>
        <Text variant="caption" tone="muted">
          Hạn phản hồi: {formatDateTimeVn(offer.responseDueAt)}
        </Text>
        <VStack gap="none">
          <Text variant="caption" tone="secondary">
            Ước tính tham khảo theo phí mặc định {split.consignmentFeeRate}% + hoa hồng{' '}
            {split.commissionRate}%:
          </Text>
          <Text variant="caption" tone="muted">
            Phí ký gửi: -{formatVnd(split.consignmentFeeVnd)} · Hoa hồng: -
            {formatVnd(split.commissionVnd)} · Thực nhận dự kiến: {formatVnd(split.sellerPayoutVnd)}
          </Text>
        </VStack>
        {isSellerOffer ? (
          <Text variant="caption" tone="muted">
            Bạn đã gửi phản đề xuất — đang chờ Film Lab phản hồi.
          </Text>
        ) : (
          <VStack gap="xs">
            <HStack gap="xs" align="center" className="flex-wrap">
              <Button
                testID="marketplace.mine.item-accept-offer"
                label={isAcceptPending ? 'Đang xác nhận...' : 'Chấp nhận đề xuất giá'}
                size="sm"
                disabled={anyPending}
                onPress={() => onAccept(offer.id)}
              />
              <Button
                testID="marketplace.mine.item-counter-offer"
                label="Đề xuất lại"
                size="sm"
                variant={activeMode === 'counter' ? 'secondary' : 'outline'}
                disabled={anyPending}
                onPress={() => setActiveMode((prev) => (prev === 'counter' ? null : 'counter'))}
              />
              <Button
                testID="marketplace.mine.item-decline-offer"
                label="Từ chối"
                size="sm"
                variant={activeMode === 'reject' ? 'secondary' : 'ghost'}
                disabled={anyPending}
                onPress={() => setActiveMode((prev) => (prev === 'reject' ? null : 'reject'))}
              />
            </HStack>

            {activeMode === 'counter' ? (
              <SellerCounterOfferForm
                offerId={offer.id}
                disabled={anyPending}
                isPending={isCounterPending}
                onSubmit={onCounter}
                onCancel={() => setActiveMode(null)}
              />
            ) : null}

            {activeMode === 'reject' ? (
              <SellerRejectOfferForm
                offerId={offer.id}
                disabled={anyPending}
                isPending={isRejectPending}
                onSubmit={onReject}
                onCancel={() => setActiveMode(null)}
              />
            ) : null}
          </VStack>
        )}
      </VStack>
    </Card>
  );
}

function SellerConditionReportSummary({
  report,
  itemName,
  onPhotoError,
}: {
  readonly report: ConditionReportResponse | null;
  readonly itemName: string;
  readonly onPhotoError: (uri: string) => void;
}) {
  const [lightboxIndex, setLightboxIndex] = useState<number | null>(null);
  if (!report) {
    return (
      <Text variant="caption" tone="muted">
        Chưa có biên bản kiểm định tại Lab.
      </Text>
    );
  }
  const photos = [...report.photos]
    .filter((photo): photo is typeof photo & { readonly downloadUrl: string } =>
      Boolean(photo.downloadUrl),
    )
    .sort((a, b) => a.displayOrder - b.displayOrder);
  const lightboxItems: readonly ImageLightboxItem[] = photos.map((photo, index) => ({
    uri: photo.downloadUrl,
    caption: `${itemName} · Ảnh kiểm định ${index + 1}/${photos.length}`,
  }));

  return (
    <VStack gap="xs">
      <HStack justify="between" align="center" gap="xs" className="flex-wrap">
        <Text variant="caption">Kiểm định: {getConditionConclusionLabel(report.conclusion)}</Text>
        {report.overallGrade ? (
          <Badge label={getConditionGradeLabel(report.overallGrade)} tone="info" />
        ) : null}
      </HStack>
      {report.correctedItemName ? (
        <Text variant="caption">Tên chuẩn xác tại Lab: {report.correctedItemName}</Text>
      ) : null}
      {report.discrepancyNote ? (
        <Text variant="caption" tone="secondary">
          Ghi chú đối chiếu: {report.discrepancyNote}
        </Text>
      ) : null}
      {report.filmExpiryDate ? (
        <Text variant="caption" tone="secondary">
          Hạn phim ghi nhận: {report.filmExpiryDate}
        </Text>
      ) : null}
      {report.declineReason ? (
        <Alert
          testID="marketplace.mine.item-decline-reason"
          tone="warning"
          message={report.declineReason}
        />
      ) : null}
      {report.checks.map((check) => (
        <Text key={check.checkCode} variant="caption" tone="muted">
          • {getCheckCodeLabel(check.checkCode)}: {getCheckResultLabel(check.result)}
          {check.note ? ` (${check.note})` : ''}
        </Text>
      ))}
      {photos.map((photo, index) => (
        <MediaImage
          key={photo.id}
          testID={`marketplace.mine.item-photo.${index}`}
          uri={photo.downloadUrl}
          accessibilityLabel={`${itemName} ảnh kiểm định ${index + 1}`}
          className="h-36 w-full rounded-lg"
          onPress={() => setLightboxIndex(index)}
          onError={() => onPhotoError(photo.downloadUrl)}
        />
      ))}
      <ImageLightboxModal
        visible={lightboxIndex !== null}
        items={lightboxItems}
        initialIndex={lightboxIndex ?? 0}
        title="Ảnh kiểm định thiết bị"
        onClose={() => setLightboxIndex(null)}
        testIDPrefix="marketplace.mine.item-lightbox"
      />
    </VStack>
  );
}

function SellerItemDetailBody({
  detail,
  isAcceptPending,
  isCounterPending,
  isRejectPending,
  acceptError,
  acceptedMsg,
  onAcceptOffer,
  onCounterOffer,
  onRejectOffer,
  onPhotoError,
}: {
  readonly detail: ConsignmentItemDetailResponse;
  readonly isAcceptPending: boolean;
  readonly isCounterPending: boolean;
  readonly isRejectPending: boolean;
  readonly acceptError: string | null;
  readonly acceptedMsg: string | null;
  readonly onAcceptOffer: (offerId: number) => void;
  readonly onCounterOffer: (
    offerId: number,
    payload: { readonly priceVnd: number; readonly justification: string },
  ) => Promise<boolean>;
  readonly onRejectOffer: (offerId: number, reason?: string) => Promise<boolean>;
  readonly onPhotoError: (uri: string) => void;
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
      <SellerOfferBox
        offer={pendingOffer}
        isAcceptPending={isAcceptPending}
        isCounterPending={isCounterPending}
        isRejectPending={isRejectPending}
        onAccept={onAcceptOffer}
        onCounter={onCounterOffer}
        onReject={onRejectOffer}
      />
      {acceptError ? (
        <Alert testID="marketplace.mine.item-accept-error" tone="danger" message={acceptError} />
      ) : null}
      {acceptedMsg ? (
        <Alert testID="marketplace.mine.item-accept-success" tone="success" message={acceptedMsg} />
      ) : null}
      <SellerConditionReportSummary
        report={detail.conditionReport}
        itemName={detail.item.itemName}
        onPhotoError={onPhotoError}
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
  const retriedUrlsRef = useRef<Set<string>>(new Set());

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
      setAcceptedMsg(null);
      setAcceptError(mapConsignmentApiError(error, 'Không thể chấp nhận đề xuất giá.'));
    },
  });

  const counterMutation = useMutation({
    mutationFn: ({
      offerId,
      priceVnd,
      justification,
    }: {
      readonly offerId: number;
      readonly priceVnd: number;
      readonly justification: string;
    }) => counterConsignmentOffer(offerId, { priceVnd, justification }),
    onSuccess: (offer) => {
      setAcceptError(null);
      setAcceptedMsg(
        `Đã gửi phản đề xuất ${formatVnd(offer.priceVnd)} (Vòng ${offer.roundNumber}/3).`,
      );
      void queryClient.invalidateQueries({ queryKey: filmLinkQueryKeys.consignmentPrivate.all });
      void queryClient.invalidateQueries({ queryKey: filmLinkQueryKeys.marketplace.all });
    },
    onError: (error) => {
      setAcceptedMsg(null);
      setAcceptError(mapConsignmentApiError(error, 'Không thể gửi phản đề xuất giá.'));
    },
  });

  const rejectMutation = useMutation({
    mutationFn: ({ offerId, reason }: { readonly offerId: number; readonly reason?: string }) =>
      rejectConsignmentOffer(offerId, reason ? { reason } : undefined),
    onSuccess: (offer) => {
      setAcceptError(null);
      setAcceptedMsg(
        `Đã từ chối đề xuất giá (${offer.itemStatus ?? ConsignmentItemStatus.AWAITING_COLLECTION}).`,
      );
      void queryClient.invalidateQueries({ queryKey: filmLinkQueryKeys.consignmentPrivate.all });
      void queryClient.invalidateQueries({ queryKey: filmLinkQueryKeys.marketplace.all });
    },
    onError: (error) => {
      setAcceptedMsg(null);
      setAcceptError(mapConsignmentApiError(error, 'Không thể từ chối đề xuất giá.'));
    },
  });

  const handleCounterOffer = async (
    offerId: number,
    payload: { readonly priceVnd: number; readonly justification: string },
  ): Promise<boolean> => {
    try {
      await counterMutation.mutateAsync({ offerId, ...payload });
      return true;
    } catch {
      return false;
    }
  };

  const handleRejectOffer = async (offerId: number, reason?: string): Promise<boolean> => {
    try {
      await rejectMutation.mutateAsync({ offerId, reason });
      return true;
    } catch {
      return false;
    }
  };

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
            isCounterPending={counterMutation.isPending}
            isRejectPending={rejectMutation.isPending}
            acceptError={acceptError}
            acceptedMsg={acceptedMsg}
            onAcceptOffer={(offerId) => acceptMutation.mutate(offerId)}
            onCounterOffer={handleCounterOffer}
            onRejectOffer={handleRejectOffer}
            onPhotoError={(uri) => {
              if (retriedUrlsRef.current.has(uri)) {
                return;
              }
              retriedUrlsRef.current.add(uri);
              void detailQuery.refetch();
            }}
          />
        ) : null}
      </VStack>
    </Card>
  );
}

function SellerBookingRow({ booking }: { readonly booking: SellerBookingSummaryResponse }) {
  const labLabel = booking.labName ?? `Lab #${booking.filmLabId}`;
  return (
    <Card tone="muted">
      <VStack gap="xs">
        <HStack justify="between" align="center" gap="xs" className="flex-wrap">
          <Text variant="secondary">#{booking.bookingCode}</Text>
          <Badge label={getBookingStatusLabel(booking.status)} tone="info" />
        </HStack>
        <Text variant="caption">
          {labLabel} · {booking.itemCount} thiết bị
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
  const price = item.agreedPriceVnd ?? item.desiredPriceVnd;
  const priceLabel = price != null ? formatVnd(price) : 'Chưa đặt giá';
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

function LivePaginationBar({
  testIdPrefix,
  page,
  totalPages,
  onChangePage,
}: {
  readonly testIdPrefix: string;
  readonly page: number;
  readonly totalPages: number;
  readonly onChangePage: (nextPage: number) => void;
}) {
  if (totalPages <= 1) {
    return null;
  }
  return (
    <HStack justify="between" align="center" gap="xs">
      <Button
        testID={`${testIdPrefix}.prev`}
        label="Trang trước"
        size="sm"
        variant="outline"
        disabled={page <= 0}
        onPress={() => onChangePage(Math.max(0, page - 1))}
      />
      <Text variant="caption" tone="muted">
        Trang {page + 1}/{totalPages}
      </Text>
      <Button
        testID={`${testIdPrefix}.next`}
        label="Trang sau"
        size="sm"
        variant="outline"
        disabled={page + 1 >= totalPages}
        onPress={() => onChangePage(page + 1)}
      />
    </HStack>
  );
}

function LiveListSection({
  isPending,
  isError,
  isEmpty,
  loadingText,
  errorAlert,
  emptyNode,
  paginationTestIdPrefix,
  page,
  totalPages,
  onChangePage,
  children,
}: {
  readonly isPending: boolean;
  readonly isError: boolean;
  readonly isEmpty: boolean;
  readonly loadingText: string;
  readonly errorAlert: ReactNode;
  readonly emptyNode: ReactNode;
  readonly paginationTestIdPrefix: string;
  readonly page: number;
  readonly totalPages: number;
  readonly onChangePage: (nextPage: number) => void;
  readonly children: ReactNode;
}) {
  return (
    <>
      {isPending ? (
        <Text variant="caption" tone="muted">
          {loadingText}
        </Text>
      ) : null}
      {isError ? errorAlert : null}
      {isEmpty ? emptyNode : null}
      {!isEmpty && !isPending && !isError ? <VStack gap="xs">{children}</VStack> : null}
      <LivePaginationBar
        testIdPrefix={paginationTestIdPrefix}
        page={page}
        totalPages={totalPages}
        onChangePage={onChangePage}
      />
    </>
  );
}

export function SellerBookingsLiveCard() {
  const [page, setPage] = useState(0);
  const [statusFilter, setStatusFilter] = useState<ConsignmentBookingStatus | 'ALL'>('ALL');
  const bookingParams =
    statusFilter === 'ALL' ? { page, size: 20 } : { status: statusFilter, page, size: 20 };
  const bookingsQuery = useQuery({
    queryKey: filmLinkQueryKeys.consignmentPrivate.bookings(bookingParams),
    queryFn: () => fetchSellerConsignmentBookings(bookingParams),
  });

  const bookings = bookingsQuery.data?.content ?? [];
  const totalPages = bookingsQuery.data?.totalPages ?? 0;
  const showEmpty = !bookingsQuery.isPending && !bookingsQuery.isError && bookings.length === 0;

  return (
    <Card testID="marketplace.mine.bookings-card">
      <VStack gap="sm">
        <Text variant="heading">Lịch hẹn ký gửi trên hệ thống</Text>
        <FilterChipGroup
          testIDPrefix="marketplace.mine.bookings-status"
          label="Trạng thái lịch hẹn"
          options={CONSIGNMENT_BOOKING_STATUS_FILTERS}
          value={statusFilter}
          onChange={(nextStatus) => {
            setStatusFilter(nextStatus);
            setPage(0);
          }}
          scrollable
        />
        <LiveListSection
          isPending={bookingsQuery.isPending}
          isError={bookingsQuery.isError}
          isEmpty={showEmpty}
          loadingText="Đang tải danh sách lịch hẹn..."
          errorAlert={
            <Alert
              testID="marketplace.mine.bookings-error"
              tone="danger"
              message={mapConsignmentApiError(
                bookingsQuery.error,
                'Không thể tải lịch hẹn ký gửi.',
              )}
            />
          }
          emptyNode={
            <Text testID="marketplace.mine.bookings-empty" variant="caption" tone="muted">
              Bạn chưa có lịch hẹn ký gửi nào trên hệ thống.
            </Text>
          }
          paginationTestIdPrefix="marketplace.mine.bookings-page"
          page={page}
          totalPages={totalPages}
          onChangePage={setPage}
        >
          {bookings.map((booking) => (
            <SellerBookingRow key={`srv-booking-${booking.id}`} booking={booking} />
          ))}
        </LiveListSection>
      </VStack>
    </Card>
  );
}

export function SellerItemsLiveCard() {
  const [page, setPage] = useState(0);
  const [statusFilter, setStatusFilter] = useState<ConsignmentItemStatus | 'ALL'>('ALL');
  const [selectedItemId, setSelectedItemId] = useState<number | null>(null);
  const itemParams =
    statusFilter === 'ALL' ? { page, size: 20 } : { status: statusFilter, page, size: 20 };
  const itemsQuery = useQuery({
    queryKey: filmLinkQueryKeys.consignmentPrivate.items(itemParams),
    queryFn: () => fetchSellerConsignmentItems(itemParams),
  });

  const items = itemsQuery.data?.content ?? [];
  const totalPages = itemsQuery.data?.totalPages ?? 0;
  const showEmpty = !itemsQuery.isPending && !itemsQuery.isError && items.length === 0;

  return (
    <Card testID="marketplace.mine.items-card">
      <VStack gap="sm">
        <Text variant="heading">Thiết bị ký gửi của bạn</Text>
        <FilterChipGroup
          testIDPrefix="marketplace.mine.items-status"
          label="Trạng thái thiết bị"
          options={CONSIGNMENT_ITEM_STATUS_FILTERS}
          value={statusFilter}
          onChange={(nextStatus) => {
            setStatusFilter(nextStatus);
            setPage(0);
            setSelectedItemId(null);
          }}
          scrollable
        />
        <LiveListSection
          isPending={itemsQuery.isPending}
          isError={itemsQuery.isError}
          isEmpty={showEmpty}
          loadingText="Đang tải danh sách thiết bị..."
          errorAlert={
            <Alert
              testID="marketplace.mine.items-error"
              tone="danger"
              message={mapConsignmentApiError(itemsQuery.error, 'Không thể tải thiết bị ký gửi.')}
            />
          }
          emptyNode={
            <Text testID="marketplace.mine.items-empty" variant="caption" tone="muted">
              Chưa có thiết bị ký gửi nào được ghi nhận.
            </Text>
          }
          paginationTestIdPrefix="marketplace.mine.items-page"
          page={page}
          totalPages={totalPages}
          onChangePage={setPage}
        >
          {items.map((item) => (
            <SellerItemRow
              key={`srv-item-${item.id}`}
              item={item}
              isSelected={selectedItemId === item.id}
              onToggle={() => setSelectedItemId(selectedItemId === item.id ? null : item.id)}
            />
          ))}
        </LiveListSection>

        {selectedItemId !== null ? (
          <SellerItemDetailPanel
            key={selectedItemId}
            itemId={selectedItemId}
            onClose={() => setSelectedItemId(null)}
          />
        ) : null}
      </VStack>
    </Card>
  );
}

export function SellerSalesAndPayoutsCard() {
  const [salesPage, setSalesPage] = useState(0);
  const [payoutsPage, setPayoutsPage] = useState(0);
  const salesQuery = useQuery({
    queryKey: filmLinkQueryKeys.consignmentPrivate.sales({ page: salesPage, size: 20 }),
    queryFn: () => fetchSellerConsignmentSales({ page: salesPage, size: 20 }),
  });
  const payoutsQuery = useQuery({
    queryKey: filmLinkQueryKeys.payouts.mine({ page: payoutsPage, size: 20 }),
    queryFn: () => fetchMyPayouts({ page: payoutsPage, size: 20 }),
  });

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

export function BuyerSalesLiveCard() {
  const [page, setPage] = useState(0);
  const [selectedSaleId, setSelectedSaleId] = useState<number | null>(null);
  const buyerSalesQuery = useQuery({
    queryKey: filmLinkQueryKeys.consignmentPrivate.buyerSales({ page, size: 20 }),
    queryFn: () => fetchBuyerConsignmentSales({ page, size: 20 }),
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
