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
  fetchMyPayoutAccount,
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
  ErrorCode,
  PAYOUT_STATUS_LABELS,
  PriceOfferParty,
  PriceOfferStatus,
} from '@/shared/domain';
import { formatDateTimeVn, formatVnd, hasErrorCode, openSafeExternalUrl } from '@/shared/lib';
import {
  Alert,
  Badge,
  type BadgeTone,
  Button,
  Card,
  FilterChipGroup,
  HStack,
  Input,
  PhotoGallery,
  type PhotoGalleryItem,
  Text,
  VStack,
} from '@/shared/ui';
import {
  CONSIGNMENT_BOOKING_STATUS_FILTERS,
  CONSIGNMENT_LIFECYCLE_GROUPS,
  type ConsignmentLifecycleGroup,
  computeEstimatedOfferSplit,
  fetchSellerItemsByStatuses,
  formatConsignmentSlotRange,
  getBookingStatusLabel,
  getCheckCodeLabel,
  getCheckResultLabel,
  getConditionConclusionLabel,
  getConditionGradeLabel,
  getConsignmentClosingReasonLabel,
  getConsignmentItemStatusLabel,
  getConsignmentListingStatusLabel,
  getItemTypeLabel,
  getLifecycleGroupStatuses,
  getOfferDeadlineState,
  getPriceOfferPartyLabel,
  getPriceOfferPurposeLabel,
  getPriceOfferStatusLabel,
  getSaleStatusLabel,
  getScopedItemStatusFilters,
  mapConsignmentApiError,
  validateCounterOfferInput,
  validateRejectOfferReason,
} from '../model/marketplace';

export function usePendingConsignmentOffersQuery() {
  return useQuery({
    queryKey: [...filmLinkQueryKeys.consignmentPrivate.all, 'pending-offers'] as const,
    queryFn: () =>
      fetchSellerItemsByStatuses(
        [ConsignmentItemStatus.AWAITING_SELLER_CONFIRMATION, ConsignmentItemStatus.NEGOTIATING],
        50,
      ),
  });
}

function getPriceOfferStatusTone(status: PriceOfferStatus): BadgeTone {
  switch (status) {
    case PriceOfferStatus.ACCEPTED:
      return 'success';
    case PriceOfferStatus.PENDING:
      return 'warning';
    case PriceOfferStatus.COUNTERED:
    case PriceOfferStatus.EXPIRED:
      return 'info';
    default:
      return 'danger';
  }
}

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

function getDeadlineBadgeTone(deadline: {
  readonly expired: boolean;
  readonly urgent: boolean;
}): BadgeTone {
  if (deadline.expired) {
    return 'danger';
  }
  return deadline.urgent ? 'warning' : 'info';
}

function SellerPayoutStatusBanner({
  onConfigurePayout,
}: {
  readonly onConfigurePayout?: () => void;
}) {
  const payoutQuery = useQuery({
    queryKey: filmLinkQueryKeys.payoutAccount.me(),
    queryFn: fetchMyPayoutAccount,
    retry: false,
  });

  if (payoutQuery.isPending) {
    return null;
  }

  const isPayoutMissing =
    (payoutQuery.isError && hasErrorCode(payoutQuery.error, ErrorCode.PAYOUT_ACCOUNT_NOT_FOUND)) ||
    (!payoutQuery.isError && payoutQuery.data == null);

  if (isPayoutMissing) {
    return (
      <VStack gap="xs">
        <Alert
          testID="marketplace.mine.item-payout-warning"
          tone="warning"
          message="Bạn chưa thiết lập tài khoản ngân hàng nhận tiền ký gửi. Hãy cấu hình trước khi chốt giá mở bán."
        />
        {onConfigurePayout ? (
          <Button
            testID="marketplace.mine.item-configure-payout"
            label="Cấu hình ngay"
            size="sm"
            variant="outline"
            onPress={onConfigurePayout}
          />
        ) : null}
      </VStack>
    );
  }

  const payoutAccount = payoutQuery.isError ? null : payoutQuery.data;
  if (!payoutAccount) {
    return null;
  }

  return (
    <Text testID="marketplace.mine.item-payout-ready" variant="caption" tone="success">
      TK nhận tiền: {payoutAccount.bankName} · •••• {payoutAccount.bankAccountNumber.slice(-4)} ·{' '}
      {payoutAccount.accountHolderName}
    </Text>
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
  onConfigurePayout,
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
  readonly onConfigurePayout?: () => void;
}) {
  const [activeMode, setActiveMode] = useState<'counter' | 'reject' | null>(null);

  if (!offer) {
    return null;
  }
  const split = computeEstimatedOfferSplit(offer.priceVnd);
  const isSellerOffer = offer.offeredByParty === PriceOfferParty.SELLER;
  const deadline = getOfferDeadlineState(offer.responseDueAt);
  const anyPending = isAcceptPending || isCounterPending || isRejectPending;
  const actionDisabled = anyPending || deadline.expired;

  return (
    <Card>
      <VStack gap="xs">
        <HStack justify="between" align="center" gap="xs" className="flex-wrap">
          <Text variant="secondary" tone="brand">
            Đề xuất giá #{offer.id} (Vòng {offer.roundNumber}/3): {formatVnd(offer.priceVnd)}
          </Text>
          <Badge
            testID="marketplace.mine.item-offer-deadline"
            label={deadline.remainingLabel}
            tone={getDeadlineBadgeTone(deadline)}
          />
        </HStack>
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
        <SellerPayoutStatusBanner onConfigurePayout={onConfigurePayout} />
        {deadline.expired ? (
          <Alert
            testID="marketplace.mine.item-offer-expired"
            tone="danger"
            message="Đề xuất giá này đã quá hạn phản hồi theo quy định nên các thao tác chốt giá tạm khóa."
          />
        ) : null}
        {isSellerOffer ? (
          <Alert
            testID="marketplace.mine.item-awaiting-lab"
            tone="info"
            message="Bạn đã gửi đề xuất giá này. Đang chờ Phòng Lab phản hồi trước khi hết hạn."
          />
        ) : (
          <VStack gap="xs">
            <Alert
              testID="marketplace.mine.item-awaiting-seller"
              tone="warning"
              message="Đề xuất đang chờ bạn phản hồi. Chấp nhận, phản đề xuất hoặc từ chối trước hạn."
            />
            <HStack gap="xs" align="center" className="flex-wrap">
              <Button
                testID="marketplace.mine.item-accept-offer"
                label={isAcceptPending ? 'Đang xác nhận...' : 'Chấp nhận đề xuất giá'}
                size="sm"
                disabled={actionDisabled}
                onPress={() => onAccept(offer.id)}
              />
              <Button
                testID="marketplace.mine.item-counter-offer"
                label="Đề xuất lại"
                size="sm"
                variant={activeMode === 'counter' ? 'secondary' : 'outline'}
                disabled={actionDisabled}
                onPress={() => setActiveMode((prev) => (prev === 'counter' ? null : 'counter'))}
              />
              <Button
                testID="marketplace.mine.item-decline-offer"
                label="Từ chối"
                size="sm"
                variant={activeMode === 'reject' ? 'secondary' : 'ghost'}
                disabled={actionDisabled}
                onPress={() => setActiveMode((prev) => (prev === 'reject' ? null : 'reject'))}
              />
            </HStack>

            {activeMode === 'counter' ? (
              <SellerCounterOfferForm
                offerId={offer.id}
                disabled={actionDisabled}
                isPending={isCounterPending}
                onSubmit={onCounter}
                onCancel={() => setActiveMode(null)}
              />
            ) : null}

            {activeMode === 'reject' ? (
              <SellerRejectOfferForm
                offerId={offer.id}
                disabled={actionDisabled}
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

function SellerOfferTimeline({ detail }: { readonly detail: ConsignmentItemDetailResponse }) {
  const sortedOffers = [...detail.offers].sort(
    (a, b) => a.roundNumber - b.roundNumber || a.id - b.id,
  );
  const latestOffer = sortedOffers.length > 0 ? sortedOffers[sortedOffers.length - 1] : null;
  if (
    sortedOffers.length === 0 &&
    detail.item.desiredPriceVnd == null &&
    detail.item.agreedPriceVnd == null
  ) {
    return null;
  }

  return (
    <VStack testID="marketplace.mine.item-offer-timeline" gap="xs">
      <Text variant="secondary">Lịch sử thương lượng & đối chiếu giá</Text>
      <Card tone="muted">
        <VStack gap="none">
          <Text variant="caption">
            Giá mong muốn:{' '}
            {detail.item.desiredPriceVnd != null ? formatVnd(detail.item.desiredPriceVnd) : '—'}
          </Text>
          <Text variant="caption">
            Đề xuất gần nhất: {latestOffer ? formatVnd(latestOffer.priceVnd) : '—'}
          </Text>
          <Text variant="caption" tone="brand">
            Giá đã chốt:{' '}
            {detail.item.agreedPriceVnd != null
              ? formatVnd(detail.item.agreedPriceVnd)
              : 'Chưa chốt'}
          </Text>
        </VStack>
      </Card>
      {sortedOffers.map((offer) => (
        <Card key={`offer-round-${offer.id}`} tone="muted">
          <VStack gap="xs">
            <HStack justify="between" align="center" gap="xs" className="flex-wrap">
              <Text variant="caption">
                Vòng {offer.roundNumber}/3 · {getPriceOfferPartyLabel(offer.offeredByParty)} ·{' '}
                {getPriceOfferPurposeLabel(offer.purpose)}
              </Text>
              <Badge
                label={getPriceOfferStatusLabel(offer.status)}
                tone={getPriceOfferStatusTone(offer.status)}
              />
            </HStack>
            <Text variant="secondary" tone="brand">
              {formatVnd(offer.priceVnd)}
            </Text>
            {offer.justification ? (
              <Text variant="caption" tone="secondary">
                {offer.justification}
              </Text>
            ) : null}
            <Text variant="caption" tone="muted">
              Hạn phản hồi: {formatDateTimeVn(offer.responseDueAt)}
              {offer.respondedAt ? ` · Phản hồi lúc: ${formatDateTimeVn(offer.respondedAt)}` : ''}
            </Text>
          </VStack>
        </Card>
      ))}
    </VStack>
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
  const galleryItems: readonly PhotoGalleryItem[] = photos.map((photo, index) => ({
    id: photo.id,
    uri: photo.downloadUrl,
    accessibilityLabel: `${itemName} ảnh kiểm định ${index + 1}`,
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
      {galleryItems.length > 0 ? (
        <PhotoGallery
          items={galleryItems}
          testIDPrefix="marketplace.mine.item-photo"
          lightboxTitle="Ảnh kiểm định thiết bị"
          onImageError={onPhotoError}
        />
      ) : null}
    </VStack>
  );
}

function SellerItemOutcomeCard({ item }: { readonly item: ConsignmentItemOverviewResponse }) {
  const resolvedListingId = item.listingId ?? item.listing?.id ?? null;
  const resolvedListingStatus = item.listingStatus ?? item.listing?.status ?? null;
  const hasSummary =
    resolvedListingId !== null ||
    resolvedListingStatus !== null ||
    item.saleStatus !== null ||
    item.sellerPayoutVnd != null;

  if (!hasSummary) {
    return null;
  }

  const listingStatusLabel = resolvedListingStatus
    ? getConsignmentListingStatusLabel(resolvedListingStatus)
    : 'Đã tạo tin';

  return (
    <Card testID="marketplace.mine.item-outcome-summary" tone="muted">
      <VStack gap="xs">
        {resolvedListingStatus || resolvedListingId ? (
          <Text variant="caption">
            Tin đăng: {listingStatusLabel}
            {resolvedListingId ? ` (#${resolvedListingId})` : ''}
          </Text>
        ) : null}
        {item.saleStatus ? (
          <Text variant="caption">Đơn bán: {getSaleStatusLabel(item.saleStatus)}</Text>
        ) : null}
        {item.sellerPayoutVnd != null ? (
          <Text variant="caption" tone="success">
            Chi trả cho người gửi: {formatVnd(item.sellerPayoutVnd)}
          </Text>
        ) : null}
        {resolvedListingId ? (
          <Button
            testID="marketplace.mine.item-open-listing"
            label="Xem tin đang mở bán"
            size="sm"
            variant="outline"
            onPress={() => router.push(`/marketplace/${resolvedListingId}`)}
          />
        ) : null}
      </VStack>
    </Card>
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
  onConfigurePayout,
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
  readonly onConfigurePayout?: () => void;
}) {
  const pendingOffer =
    detail.offers.find((offer) => offer.status === PriceOfferStatus.PENDING) ??
    detail.item.pendingOffer ??
    null;
  const labLabel = detail.item.labName ?? `Lab #${detail.item.filmLabId ?? '—'}`;
  const correctedName = detail.conditionReport?.correctedItemName?.trim();
  const hasDistinctCorrectedName =
    Boolean(correctedName) && correctedName !== detail.item.itemName.trim();

  return (
    <VStack gap="xs">
      <Text variant="caption" tone="muted">
        {getItemTypeLabel(detail.item.itemType)} · {getConditionGradeLabel(detail.item.grade)} ·{' '}
        {labLabel}
      </Text>
      {hasDistinctCorrectedName ? (
        <Text testID="marketplace.mine.item-corrected-name" variant="caption" tone="brand">
          Tên sau kiểm định tại Lab: {correctedName} (Gửi ban đầu: {detail.item.itemName})
        </Text>
      ) : null}
      {detail.sellerDescription ? (
        <Text variant="caption" tone="secondary">
          Mô tả của bạn: {detail.sellerDescription}
        </Text>
      ) : null}
      {detail.item.closingReason ? (
        <Alert
          testID="marketplace.mine.item-closing-reason"
          tone="warning"
          message={`Lý do đóng hồ sơ: ${getConsignmentClosingReasonLabel(detail.item.closingReason)}`}
        />
      ) : null}
      <SellerItemOutcomeCard item={detail.item} />
      <SellerOfferBox
        offer={pendingOffer}
        isAcceptPending={isAcceptPending}
        isCounterPending={isCounterPending}
        isRejectPending={isRejectPending}
        onAccept={onAcceptOffer}
        onCounter={onCounterOffer}
        onReject={onRejectOffer}
        onConfigurePayout={onConfigurePayout}
      />
      {acceptError ? (
        <Alert testID="marketplace.mine.item-accept-error" tone="danger" message={acceptError} />
      ) : null}
      {acceptedMsg ? (
        <Alert testID="marketplace.mine.item-accept-success" tone="success" message={acceptedMsg} />
      ) : null}
      <SellerOfferTimeline detail={detail} />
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
  onConfigurePayout,
}: {
  readonly itemId: number;
  readonly onClose?: () => void;
  readonly onConfigurePayout?: () => void;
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
          {onClose ? (
            <Button
              testID="marketplace.mine.item-detail-close"
              label="Đóng"
              size="sm"
              variant="ghost"
              onPress={onClose}
            />
          ) : null}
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
            onConfigurePayout={onConfigurePayout}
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

function SellerItemOfferHint({ offer }: { readonly offer: PendingOfferResponse | null }) {
  if (!offer) {
    return null;
  }
  const deadline = getOfferDeadlineState(offer.responseDueAt);
  const waitingOnLab = offer.offeredByParty === PriceOfferParty.SELLER;
  return (
    <Text variant="caption" tone={waitingOnLab ? 'secondary' : 'brand'}>
      {waitingOnLab ? 'Đã phản đề xuất · Chờ Lab' : 'Chờ phản hồi'} · Vòng {offer.roundNumber}/3:{' '}
      {formatVnd(offer.priceVnd)} ({deadline.remainingLabel})
    </Text>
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
  const resolvedListingId = item.listingId ?? item.listing?.id ?? null;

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
        <SellerItemOfferHint offer={item.pendingOffer} />
        {item.saleStatus ? (
          <Text variant="caption" tone="secondary">
            Đơn bán: {getSaleStatusLabel(item.saleStatus)}
            {item.sellerPayoutVnd != null ? ` · Chi trả: ${formatVnd(item.sellerPayoutVnd)}` : ''}
          </Text>
        ) : null}
        {item.closingReason ? (
          <Text variant="caption" tone="muted">
            Lý do đóng: {getConsignmentClosingReasonLabel(item.closingReason)}
          </Text>
        ) : null}
        <HStack gap="xs" align="center" className="flex-wrap">
          <Button
            testID={`marketplace.mine.item-detail-btn.${item.id}`}
            label={isSelected ? 'Đang xem chi tiết' : 'Xem kiểm định & đề xuất'}
            size="sm"
            variant="outline"
            onPress={onToggle}
          />
          {resolvedListingId ? (
            <Button
              testID={`marketplace.mine.item-open-listing.${item.id}`}
              label="Xem tin đăng"
              size="sm"
              variant="ghost"
              onPress={() => router.push(`/marketplace/${resolvedListingId}`)}
            />
          ) : null}
        </HStack>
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

function PendingOfferSelectorRow({
  item,
  isSelected,
  onSelect,
}: {
  readonly item: ConsignmentItemOverviewResponse;
  readonly isSelected: boolean;
  readonly onSelect: () => void;
}) {
  const deadline = item.pendingOffer
    ? getOfferDeadlineState(item.pendingOffer.responseDueAt)
    : null;
  const offerPriceSegment = item.pendingOffer
    ? ` · Đề xuất: ${formatVnd(item.pendingOffer.priceVnd)}`
    : '';
  const desiredPriceLabel = item.desiredPriceVnd != null ? formatVnd(item.desiredPriceVnd) : '—';

  return (
    <Card tone={isSelected ? 'elevated' : 'muted'}>
      <VStack gap="xs">
        <HStack justify="between" align="center" gap="xs" className="flex-wrap">
          <Text variant="secondary">{item.itemName}</Text>
          <Badge
            label={deadline ? deadline.remainingLabel : getConsignmentItemStatusLabel(item.status)}
            tone={deadline ? getDeadlineBadgeTone(deadline) : getItemStatusTone(item.status)}
          />
        </HStack>
        <Text variant="caption" tone="muted">
          {getItemTypeLabel(item.itemType)} · {getConditionGradeLabel(item.grade)} ·{' '}
          {item.labName ?? `Lab #${item.filmLabId ?? '—'}`}
        </Text>
        <Text variant="caption">
          Mong muốn: {desiredPriceLabel}
          {offerPriceSegment}
        </Text>
        <Button
          testID={`marketplace.mine.offer-select.${item.id}`}
          label={isSelected ? 'Đang xem & xử lý' : 'Chọn xem & xử lý'}
          size="sm"
          variant={isSelected ? 'secondary' : 'outline'}
          onPress={onSelect}
        />
      </VStack>
    </Card>
  );
}

function PendingOffersBody({
  isPending,
  isError,
  error,
  items,
  effectiveItemId,
  onRetry,
  onSelect,
  onGoToItems,
  onConfigurePayout,
}: {
  readonly isPending: boolean;
  readonly isError: boolean;
  readonly error: unknown;
  readonly items: readonly ConsignmentItemOverviewResponse[];
  readonly effectiveItemId: number | null;
  readonly onRetry: () => void;
  readonly onSelect: (itemId: number) => void;
  readonly onGoToItems?: () => void;
  readonly onConfigurePayout?: () => void;
}) {
  if (isPending) {
    return (
      <Text testID="marketplace.mine.offers-loading" variant="caption" tone="muted">
        Đang tải danh sách đề xuất giá chờ xử lý...
      </Text>
    );
  }

  if (isError) {
    return (
      <VStack gap="xs">
        <Alert
          testID="marketplace.mine.offers-error"
          tone="danger"
          message={mapConsignmentApiError(error, 'Không thể tải danh sách đề xuất giá.')}
        />
        <Button
          testID="marketplace.mine.offers-retry"
          label="Thử lại"
          size="sm"
          variant="outline"
          onPress={onRetry}
        />
      </VStack>
    );
  }

  if (items.length === 0) {
    return (
      <VStack gap="xs">
        <Alert
          testID="marketplace.mine.offers-empty"
          tone="info"
          message="Hiện không có đề xuất giá nào cần phản hồi."
        />
        {onGoToItems ? (
          <Button
            testID="marketplace.mine.offers-go-items"
            label="Xem thiết bị đang gửi"
            size="sm"
            variant="outline"
            onPress={onGoToItems}
          />
        ) : null}
      </VStack>
    );
  }

  return (
    <VStack gap="sm">
      {items.map((item) => (
        <PendingOfferSelectorRow
          key={`offer-item-${item.id}`}
          item={item}
          isSelected={item.id === effectiveItemId}
          onSelect={() => onSelect(item.id)}
        />
      ))}
      {effectiveItemId !== null ? (
        <SellerItemDetailPanel
          key={`offer-detail-${effectiveItemId}`}
          itemId={effectiveItemId}
          onConfigurePayout={onConfigurePayout}
        />
      ) : null}
    </VStack>
  );
}

export function PendingOffersReviewCard({
  onGoToItems,
  onConfigurePayout,
}: {
  readonly onGoToItems?: () => void;
  readonly onConfigurePayout?: () => void;
}) {
  const [selectedItemId, setSelectedItemId] = useState<number | null>(null);
  const pendingQuery = usePendingConsignmentOffersQuery();
  const pendingItems = pendingQuery.data ?? [];
  const effectiveItemId = pendingItems.some((item) => item.id === selectedItemId)
    ? selectedItemId
    : (pendingItems[0]?.id ?? null);

  return (
    <Card testID="marketplace.mine.offers-card">
      <VStack gap="sm">
        <HStack justify="between" align="center" gap="xs" className="flex-wrap">
          <Text variant="heading">Duyệt giá đề xuất</Text>
          {pendingItems.length > 0 ? (
            <Badge label={`${pendingItems.length} thiết bị`} tone="warning" />
          ) : null}
        </HStack>
        <Text variant="caption" tone="muted">
          Tự động tổng hợp các thiết bị đã kiểm định và đang có đề xuất giá chờ phản hồi hoặc đang
          thương lượng.
        </Text>
        <PendingOffersBody
          isPending={pendingQuery.isPending}
          isError={pendingQuery.isError}
          error={pendingQuery.error}
          items={pendingItems}
          effectiveItemId={effectiveItemId}
          onRetry={() => void pendingQuery.refetch()}
          onSelect={setSelectedItemId}
          onGoToItems={onGoToItems}
          onConfigurePayout={onConfigurePayout}
        />
      </VStack>
    </Card>
  );
}

export function SellerItemsLiveCard({
  onConfigurePayout,
}: {
  readonly onConfigurePayout?: () => void;
}) {
  const [page, setPage] = useState(0);
  const [lifecycleGroup, setLifecycleGroup] = useState<ConsignmentLifecycleGroup>('ALL');
  const [statusFilter, setStatusFilter] = useState<ConsignmentItemStatus | 'ALL'>('ALL');
  const [selectedItemId, setSelectedItemId] = useState<number | null>(null);
  const groupStatuses = getLifecycleGroupStatuses(lifecycleGroup);
  const scopedStatusFilters = getScopedItemStatusFilters(lifecycleGroup);
  const isMultiStatusGroup = lifecycleGroup !== 'ALL' && statusFilter === 'ALL';
  const itemParams =
    statusFilter === 'ALL' ? { page, size: 20 } : { status: statusFilter, page, size: 20 };

  const pagedItemsQuery = useQuery({
    queryKey: filmLinkQueryKeys.consignmentPrivate.items(itemParams),
    queryFn: () => fetchSellerConsignmentItems(itemParams),
    enabled: !isMultiStatusGroup,
  });

  const groupedItemsQuery = useQuery({
    queryKey: [...filmLinkQueryKeys.consignmentPrivate.all, 'group', lifecycleGroup] as const,
    queryFn: () => fetchSellerItemsByStatuses(groupStatuses, 50),
    enabled: isMultiStatusGroup,
  });

  const isPending = isMultiStatusGroup ? groupedItemsQuery.isPending : pagedItemsQuery.isPending;
  const isError = isMultiStatusGroup ? groupedItemsQuery.isError : pagedItemsQuery.isError;
  const queryError = isMultiStatusGroup ? groupedItemsQuery.error : pagedItemsQuery.error;
  const items = isMultiStatusGroup
    ? (groupedItemsQuery.data ?? [])
    : (pagedItemsQuery.data?.content ?? []);
  const totalPages = isMultiStatusGroup
    ? items.length > 0
      ? 1
      : 0
    : (pagedItemsQuery.data?.totalPages ?? 0);
  const showEmpty = !isPending && !isError && items.length === 0;

  return (
    <Card testID="marketplace.mine.items-card">
      <VStack gap="sm">
        <Text variant="heading">Thiết bị ký gửi của bạn</Text>
        <FilterChipGroup
          testIDPrefix="marketplace.mine.items-group"
          label="Nhóm quy trình"
          options={CONSIGNMENT_LIFECYCLE_GROUPS.map((group) => ({
            value: group.value,
            label: group.label,
          }))}
          value={lifecycleGroup}
          onChange={(nextGroup) => {
            setLifecycleGroup(nextGroup);
            setStatusFilter('ALL');
            setPage(0);
            setSelectedItemId(null);
          }}
          scrollable
        />
        <FilterChipGroup
          testIDPrefix="marketplace.mine.items-status"
          label="Trạng thái chi tiết"
          options={scopedStatusFilters}
          value={statusFilter}
          onChange={(nextStatus) => {
            setStatusFilter(nextStatus);
            setPage(0);
            setSelectedItemId(null);
          }}
          scrollable
        />
        <LiveListSection
          isPending={isPending}
          isError={isError}
          isEmpty={showEmpty}
          loadingText="Đang tải danh sách thiết bị..."
          errorAlert={
            <Alert
              testID="marketplace.mine.items-error"
              tone="danger"
              message={mapConsignmentApiError(queryError, 'Không thể tải thiết bị ký gửi.')}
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
            onConfigurePayout={onConfigurePayout}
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
