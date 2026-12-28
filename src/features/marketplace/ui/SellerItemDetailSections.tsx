import { router } from 'expo-router';
import type {
  ConditionReportResponse,
  ConsignmentExpiryChoiceRequest,
  ConsignmentItemDetailResponse,
  ConsignmentItemOverviewResponse,
} from '@/shared/api';
import { ConsignmentListingStatus, PriceOfferStatus } from '@/shared/domain';
import { formatDateTimeVn, formatVnd } from '@/shared/lib';
import {
  Alert,
  Badge,
  Button,
  Card,
  HStack,
  PhotoGallery,
  type PhotoGalleryItem,
  Text,
  VStack,
} from '@/shared/ui';
import {
  getCheckCodeLabel,
  getCheckResultLabel,
  getConditionConclusionLabel,
  getConditionGradeLabel,
  getConsignmentClosingReasonLabel,
  getConsignmentListingStatusLabel,
  getItemTypeLabel,
  getPriceOfferPartyLabel,
  getPriceOfferPurposeLabel,
  getPriceOfferStatusLabel,
  getSaleStatusLabel,
} from '../model/marketplace';
import { getPriceOfferStatusTone } from './ConsignmentLiveListParts';
import { SellerExpiryChoiceSection } from './SellerExpiryChoiceSection';
import { SellerOfferBox } from './SellerOfferBox';

export function SellerOfferTimeline({
  detail,
}: {
  readonly detail: ConsignmentItemDetailResponse;
}) {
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

export function SellerConditionReportSummary({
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

export function SellerItemOutcomeCard({
  item,
}: {
  readonly item: ConsignmentItemOverviewResponse;
}) {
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

export function SellerItemDetailBody({
  detail,
  isAcceptPending,
  isCounterPending,
  isRejectPending,
  isExpiryPending = false,
  acceptError,
  acceptedMsg,
  onAcceptOffer,
  onCounterOffer,
  onRejectOffer,
  onAcceptPriceReduction,
  onRejectPriceReduction,
  onSubmitExpiryChoice,
  onPhotoError,
  onConfigurePayout,
}: {
  readonly detail: ConsignmentItemDetailResponse;
  readonly isAcceptPending: boolean;
  readonly isCounterPending: boolean;
  readonly isRejectPending: boolean;
  readonly isExpiryPending?: boolean;
  readonly acceptError: string | null;
  readonly acceptedMsg: string | null;
  readonly onAcceptOffer: (offerId: number) => void;
  readonly onCounterOffer: (
    offerId: number,
    payload: { readonly priceVnd: number; readonly justification: string },
  ) => Promise<boolean>;
  readonly onRejectOffer: (offerId: number, reason?: string) => Promise<boolean>;
  readonly onAcceptPriceReduction?: (listingId: number) => void;
  readonly onRejectPriceReduction?: (listingId: number, reason?: string) => Promise<boolean>;
  readonly onSubmitExpiryChoice?: (
    listingId: number,
    payload: ConsignmentExpiryChoiceRequest,
  ) => Promise<boolean>;
  readonly onPhotoError: (uri: string) => void;
  readonly onConfigurePayout?: () => void;
}) {
  const pendingOffer =
    detail.offers.find((offer) => offer.status === PriceOfferStatus.PENDING) ??
    detail.item.pendingOffer ??
    null;
  const resolvedListingId = detail.item.listingId ?? detail.item.listing?.id ?? null;
  const resolvedListingStatus = detail.item.listingStatus ?? detail.item.listing?.status ?? null;
  const currentListingPrice = detail.item.listing?.priceVnd ?? detail.item.agreedPriceVnd ?? null;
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
        listingId={resolvedListingId}
        isAcceptPending={isAcceptPending}
        isCounterPending={isCounterPending}
        isRejectPending={isRejectPending}
        onAccept={onAcceptOffer}
        onCounter={onCounterOffer}
        onReject={onRejectOffer}
        onAcceptPriceReduction={onAcceptPriceReduction}
        onRejectPriceReduction={onRejectPriceReduction}
        onConfigurePayout={onConfigurePayout}
      />
      {resolvedListingId !== null &&
      resolvedListingStatus === ConsignmentListingStatus.ON_SALE &&
      onSubmitExpiryChoice ? (
        <SellerExpiryChoiceSection
          listingId={resolvedListingId}
          currentPriceVnd={currentListingPrice}
          isPending={isExpiryPending}
          apiError={acceptError}
          successMessage={acceptedMsg}
          onSubmitChoice={onSubmitExpiryChoice}
        />
      ) : null}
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
