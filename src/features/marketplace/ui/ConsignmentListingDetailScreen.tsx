import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { router, useLocalSearchParams } from 'expo-router';
import { useRef, useState } from 'react';
import {
  type ConsignmentListingDetailResponse,
  type ConsignmentSaleResponse,
  createConsignmentPurchase,
  fetchConsignmentListingDetail,
  fetchPaymentByCode,
  filmLinkQueryKeys,
  type PaymentResponse,
  SIGNED_URL_STALE_TIME_MS,
  verifyVnpayReturn,
} from '@/shared/api';
import {
  authStore,
  ConditionConclusion,
  ConsignmentHandoverMethod,
  ConsignmentPaymentMethod,
  ConsignmentSaleStatus,
  ErrorCode,
} from '@/shared/domain';
import { useConsignmentHistory, useRefreshOnFocus } from '@/shared/hooks';
import {
  createIdempotencyKey,
  firstRouteParam,
  formatDateTimeVn,
  formatDateVn,
  formatVnd,
  hasErrorCode,
  type RawRouteParam,
  useStore,
} from '@/shared/lib';
import {
  Alert,
  Badge,
  Button,
  Card,
  HStack,
  IconButton,
  type ImageLightboxItem,
  ImageLightboxModal,
  MediaImage,
  Screen,
  Text,
  VnpayCheckoutModal,
  VStack,
} from '@/shared/ui';
import {
  getCheckCodeLabel,
  getCheckResultLabel,
  getCheckResultTone,
  getConditionConclusionLabel,
  getConditionGradeLabel,
  getItemTypeLabel,
  getSaleStatusLabel,
  mapConsignmentApiError,
} from '../model/marketplace';

function parseListingId(raw: string | undefined): number | null {
  if (!raw) {
    return null;
  }
  const parsed = Number(raw);
  return Number.isInteger(parsed) && parsed > 0 ? parsed : null;
}

function isTerminalPurchaseError(error: unknown): boolean {
  return (
    hasErrorCode(error, ErrorCode.CONSIGNMENT_LISTING_UNAVAILABLE) ||
    hasErrorCode(error, ErrorCode.CONSIGNMENT_SELF_PURCHASE_FORBIDDEN) ||
    hasErrorCode(error, ErrorCode.CONSIGNMENT_LISTING_NOT_FOUND) ||
    hasErrorCode(error, ErrorCode.VALIDATION_ERROR)
  );
}

function ListingPhotosCard({
  detail,
  onExpiredMedia,
}: {
  readonly detail: ConsignmentListingDetailResponse;
  readonly onExpiredMedia: () => void;
}) {
  const retriedUrlsRef = useRef<Set<string>>(new Set());
  const [lightboxIndex, setLightboxIndex] = useState<number | null>(null);
  const photos = [...detail.conditionReport.photos]
    .filter((photo): photo is typeof photo & { readonly downloadUrl: string } =>
      Boolean(photo.downloadUrl),
    )
    .sort((a, b) => a.displayOrder - b.displayOrder);

  const handleImageError = (uri: string) => {
    if (retriedUrlsRef.current.has(uri)) {
      return;
    }
    retriedUrlsRef.current.add(uri);
    onExpiredMedia();
  };

  if (photos.length === 0) {
    return (
      <Card tone="muted">
        <Text variant="caption" tone="muted">
          Chưa có ảnh kiểm định khả dụng cho thiết bị này.
        </Text>
      </Card>
    );
  }

  const lightboxItems: readonly ImageLightboxItem[] = photos.map((photo, index) => ({
    uri: photo.downloadUrl,
    caption: `${detail.title} · Ảnh kiểm định ${index + 1}/${photos.length}`,
  }));

  return (
    <VStack gap="sm">
      {photos.map((photo, index) => (
        <MediaImage
          key={photo.id}
          testID={`marketplace.detail.photo.${index}`}
          uri={photo.downloadUrl}
          accessibilityLabel={`${detail.title} ảnh kiểm định ${index + 1}`}
          onPress={() => setLightboxIndex(index)}
          onError={() => handleImageError(photo.downloadUrl)}
        />
      ))}
      <Text variant="caption" tone="muted">
        Nhấn vào ảnh để xem toàn màn hình.
      </Text>
      <ImageLightboxModal
        visible={lightboxIndex !== null}
        items={lightboxItems}
        initialIndex={lightboxIndex ?? 0}
        title="Ảnh kiểm định thiết bị"
        onClose={() => setLightboxIndex(null)}
        testIDPrefix="marketplace.detail.lightbox"
      />
    </VStack>
  );
}

function ConditionReportCard({ detail }: { readonly detail: ConsignmentListingDetailResponse }) {
  const report = detail.conditionReport;

  return (
    <Card tone="muted">
      <VStack gap="sm">
        <HStack justify="between" align="center" gap="xs" className="flex-wrap">
          <Text variant="heading">Biên bản kiểm định Lab</Text>
          <Badge
            label={getConditionConclusionLabel(report.conclusion)}
            tone={report.conclusion === ConditionConclusion.ACCEPTED ? 'success' : 'danger'}
          />
        </HStack>

        <HStack gap="xs" className="flex-wrap">
          <Badge label={getConditionGradeLabel(report.overallGrade)} tone="info" />
          <Badge label={`Kiểm định: ${formatDateTimeVn(report.inspectedAt)}`} tone="neutral" />
        </HStack>

        {report.correctedItemName ? (
          <Text variant="secondary">Tên chuẩn xác tại Lab: {report.correctedItemName}</Text>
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

        {report.checks.length === 0 ? (
          <Text variant="caption" tone="muted">
            Chưa có hạng mục kiểm tra chi tiết.
          </Text>
        ) : (
          <VStack gap="xs">
            {report.checks.map((check) => (
              <Card key={check.checkCode}>
                <VStack gap="none">
                  <HStack justify="between" align="center" gap="xs" className="flex-wrap">
                    <Text variant="secondary">{getCheckCodeLabel(check.checkCode)}</Text>
                    <Badge
                      label={getCheckResultLabel(check.result)}
                      tone={getCheckResultTone(check.result)}
                    />
                  </HStack>
                  {check.note ? (
                    <Text variant="caption" tone="muted">
                      {check.note}
                    </Text>
                  ) : null}
                </VStack>
              </Card>
            ))}
          </VStack>
        )}
      </VStack>
    </Card>
  );
}

function CreatedSaleCard({
  sale,
  checkedPayment,
  statusError,
  isChecking,
  onReopenVnpay,
  onCheckPayment,
}: {
  readonly sale: ConsignmentSaleResponse;
  readonly checkedPayment: PaymentResponse | null;
  readonly statusError: string | null;
  readonly isChecking: boolean;
  readonly onReopenVnpay: () => void;
  readonly onCheckPayment: () => void;
}) {
  const effectiveStatus =
    checkedPayment?.status === 'SUCCEEDED' ? ConsignmentSaleStatus.AWAITING_HANDOVER : sale.status;

  return (
    <Card testID="marketplace.detail.sale-card" tone="brand">
      <VStack gap="sm">
        <HStack justify="between" align="center" gap="xs" className="flex-wrap">
          <Text variant="heading">Đơn mua ký gửi #{sale.saleCode}</Text>
          <Badge
            label={getSaleStatusLabel(effectiveStatus)}
            tone={effectiveStatus === ConsignmentSaleStatus.AWAITING_HANDOVER ? 'success' : 'info'}
          />
        </HStack>
        <Text variant="secondary" tone="brand">
          Tổng thanh toán: {formatVnd(sale.totalVnd)}
        </Text>
        <Text variant="caption" tone="secondary">
          Hạn thanh toán: {formatDateTimeVn(sale.paymentDueAt)} · Nhận tại Film Lab
        </Text>
        {checkedPayment ? (
          <Text variant="caption" tone="secondary">
            Trạng thái giao dịch {checkedPayment.transactionCode}: {checkedPayment.status}
          </Text>
        ) : null}
        {statusError ? (
          <Alert testID="marketplace.detail.buy-error" tone="danger" message={statusError} />
        ) : null}
        <HStack gap="xs" className="flex-wrap">
          {sale.paymentLink?.paymentUrl &&
          effectiveStatus === ConsignmentSaleStatus.AWAITING_PAYMENT ? (
            <Button
              testID="marketplace.detail.reopen-vnpay"
              label="Mở lại cổng VNPay"
              variant="primary"
              size="sm"
              className="flex-1"
              onPress={onReopenVnpay}
            />
          ) : null}
          {sale.paymentLink?.transactionCode ? (
            <Button
              testID="marketplace.detail.check-payment"
              label={isChecking ? 'Đang kiểm tra...' : 'Kiểm tra thanh toán'}
              variant="outline"
              size="sm"
              className="flex-1"
              disabled={isChecking}
              onPress={onCheckPayment}
            />
          ) : null}
        </HStack>
      </VStack>
    </Card>
  );
}

function BuyerCheckoutSection({
  detail,
  isAuthenticated,
  createdSale,
  checkedPayment,
  buyError,
  paymentCheckError,
  isPurchasing,
  isCheckingPayment,
  onBuy,
  onReopenVnpay,
  onCheckPayment,
}: {
  readonly detail: ConsignmentListingDetailResponse;
  readonly isAuthenticated: boolean;
  readonly createdSale: ConsignmentSaleResponse | null;
  readonly checkedPayment: PaymentResponse | null;
  readonly buyError: string | null;
  readonly paymentCheckError: string | null;
  readonly isPurchasing: boolean;
  readonly isCheckingPayment: boolean;
  readonly onBuy: () => void;
  readonly onReopenVnpay: () => void;
  readonly onCheckPayment: () => void;
}) {
  if (createdSale) {
    return (
      <CreatedSaleCard
        sale={createdSale}
        checkedPayment={checkedPayment}
        statusError={paymentCheckError}
        isChecking={isCheckingPayment}
        onReopenVnpay={onReopenVnpay}
        onCheckPayment={onCheckPayment}
      />
    );
  }
  if (!isAuthenticated) {
    return (
      <Card testID="marketplace.detail.auth-required">
        <VStack gap="sm">
          <Text variant="heading">Đăng nhập để đặt mua thiết bị</Text>
          <Text variant="secondary" tone="muted">
            Thanh toán trực tuyến qua cổng VNPay và nhận máy trực tiếp tại Film Lab giữ máy.
          </Text>
          <Button
            testID="marketplace.detail.login"
            label="Đăng nhập"
            variant="primary"
            onPress={() => router.push('/(auth)/login')}
          />
        </VStack>
      </Card>
    );
  }
  return (
    <Card>
      <VStack gap="sm">
        <Text variant="heading">Đặt mua thiết bị ký gửi</Text>
        {!detail.isPickupAtLab ? (
          <Alert
            testID="marketplace.detail.pickup-required"
            tone="warning"
            message="Tin đăng này chưa hỗ trợ nhận trực tiếp tại Lab nên chưa thể đặt mua qua ứng dụng."
          />
        ) : (
          <Alert
            testID="marketplace.detail.pickup-notice"
            tone="info"
            message="Đơn mua ký gửi thanh toán trực tuyến qua VNPay và nhận trực tiếp tại Film Lab giữ máy. Vui lòng đối chiếu kỹ biên bản kiểm định và ảnh thực tế trước khi xác nhận mua."
          />
        )}
        {buyError ? (
          <Alert testID="marketplace.detail.buy-error" tone="danger" message={buyError} />
        ) : null}
        <Button
          testID="marketplace.detail.buy-btn"
          label={isPurchasing ? 'Đang tạo đơn VNPay...' : 'Mua ngay qua VNPay'}
          variant="primary"
          disabled={!detail.isPickupAtLab || isPurchasing}
          onPress={onBuy}
        />
      </VStack>
    </Card>
  );
}

function DetailOverviewCard({ detail }: { readonly detail: ConsignmentListingDetailResponse }) {
  return (
    <Card>
      <VStack gap="xs">
        <HStack gap="xs" className="flex-wrap">
          <Badge label={getItemTypeLabel(detail.itemType)} tone="neutral" />
          <Badge
            label={getConditionGradeLabel(detail.conditionReport.overallGrade)}
            tone="success"
          />
        </HStack>
        <Text variant="title">{detail.title}</Text>
        <Text variant="secondary" tone="secondary">
          Model: {detail.itemName}
        </Text>
        <Text variant="section" tone="brand">
          {formatVnd(detail.priceVnd)}
        </Text>
        <Text variant="secondary">{detail.description}</Text>
        <Text variant="caption" tone="secondary">
          Giữ máy & kiểm định: {detail.labName ?? `Film Lab #${detail.filmLabId}`}
          {detail.labAddress ? ` · ${detail.labAddress}` : ''}
        </Text>
        <Text variant="caption" tone="muted">
          Đăng ngày {formatDateVn(detail.publishedAt)} · Hạn đến {formatDateVn(detail.expiresAt)}
        </Text>
      </VStack>
    </Card>
  );
}

export function ConsignmentListingDetailScreen() {
  const params = useLocalSearchParams<{ listingId?: RawRouteParam }>();
  const listingId = parseListingId(firstRouteParam(params.listingId));
  const user = useStore(authStore, (state) => state.user);
  const queryClient = useQueryClient();
  const { recordPurchase, updatePurchaseStatus } = useConsignmentHistory({
    accountId: user?.id ?? null,
  });

  const [idempotencyKey, setIdempotencyKey] = useState<string>(() => createIdempotencyKey());
  const [createdSale, setCreatedSale] = useState<ConsignmentSaleResponse | null>(null);
  const [modalPaymentUrl, setModalPaymentUrl] = useState<string | null>(null);
  const [buyError, setBuyError] = useState<string | null>(null);
  const [checkedPayment, setCheckedPayment] = useState<PaymentResponse | null>(null);
  const [paymentCheckError, setPaymentCheckError] = useState<string | null>(null);

  const detailQuery = useQuery({
    queryKey: filmLinkQueryKeys.marketplace.detail(listingId ?? 0),
    queryFn: () => fetchConsignmentListingDetail(listingId ?? 0),
    enabled: listingId !== null && createdSale === null,
    staleTime: SIGNED_URL_STALE_TIME_MS,
  });

  useRefreshOnFocus(() =>
    listingId !== null && createdSale === null ? detailQuery.refetch() : undefined,
  );

  const invalidateCatalogLists = () => {
    void queryClient.invalidateQueries({ queryKey: filmLinkQueryKeys.marketplace.listings() });
    void queryClient.invalidateQueries({
      queryKey: filmLinkQueryKeys.marketplace.infiniteListings(),
    });
  };

  const purchaseMutation = useMutation({
    mutationFn: (targetListing: ConsignmentListingDetailResponse) =>
      createConsignmentPurchase(targetListing.id, {
        idempotencyKey,
        paymentMethod: ConsignmentPaymentMethod.ONLINE,
        handoverMethod: ConsignmentHandoverMethod.PICKUP_AT_LAB,
      }),
    onSuccess: async (sale, targetListing) => {
      setBuyError(null);
      setCreatedSale(sale);
      setModalPaymentUrl(sale.paymentLink?.paymentUrl ?? null);
      await recordPurchase({
        saleId: sale.id,
        saleCode: sale.saleCode,
        listingId: targetListing.id,
        title: targetListing.title,
        filmLabId: sale.filmLabId,
        labName: targetListing.labName,
        totalVnd: sale.totalVnd,
        status: sale.status,
        paymentDueAt: sale.paymentDueAt,
        transactionCode: sale.paymentLink?.transactionCode ?? null,
        createdAt: sale.createdAt,
      });
      setIdempotencyKey(createIdempotencyKey());
      invalidateCatalogLists();
    },
    onError: (error) => {
      setBuyError(mapConsignmentApiError(error, 'Không thể tạo đơn mua thiết bị ký gửi.'));
      if (isTerminalPurchaseError(error)) {
        setIdempotencyKey(createIdempotencyKey());
        invalidateCatalogLists();
      }
    },
  });

  const checkPaymentMutation = useMutation({
    mutationFn: (transactionCode: string) => fetchPaymentByCode(transactionCode),
    onSuccess: async (payment) => {
      setPaymentCheckError(null);
      setCheckedPayment(payment);
      if (payment.status === 'SUCCEEDED' && createdSale) {
        await updatePurchaseStatus(createdSale.id, ConsignmentSaleStatus.AWAITING_HANDOVER);
        void queryClient.invalidateQueries({ queryKey: filmLinkQueryKeys.marketplace.all });
      }
    },
    onError: (error) => {
      setPaymentCheckError(mapConsignmentApiError(error, 'Không thể kiểm tra trạng thái VNPay.'));
    },
  });

  if (listingId === null) {
    return (
      <Screen testID="marketplace.detail.screen" edges="all" padded>
        <VStack gap="md">
          <IconButton
            testID="marketplace.detail.back"
            icon="arrow-back"
            accessibilityLabel="Quay lại chợ ký gửi"
            onPress={() => router.back()}
          />
          <Alert
            testID="marketplace.detail.error"
            tone="danger"
            message="Mã tin đăng ký gửi không hợp lệ."
          />
        </VStack>
      </Screen>
    );
  }

  const detail = detailQuery.data;

  return (
    <Screen
      testID="marketplace.detail.screen"
      scroll
      edges="all"
      refreshing={detailQuery.isRefetching}
      onRefresh={createdSale ? undefined : () => void detailQuery.refetch()}
    >
      <VStack gap="md">
        <HStack justify="between" align="center" gap="sm">
          <IconButton
            testID="marketplace.detail.back"
            icon="arrow-back"
            accessibilityLabel="Quay lại chợ ký gửi"
            onPress={() => router.back()}
          />
          <Text variant="heading" className="flex-1">
            Chi tiết thiết bị ký gửi
          </Text>
        </HStack>

        {detailQuery.isPending && !detail ? (
          <Card testID="marketplace.detail.loading">
            <Text variant="secondary" tone="muted">
              Đang tải thông tin thiết bị và biên bản kiểm định...
            </Text>
          </Card>
        ) : detailQuery.isError && !detail && !createdSale ? (
          <VStack gap="sm">
            <Alert
              testID="marketplace.detail.error"
              tone="danger"
              message={mapConsignmentApiError(detailQuery.error)}
            />
            <Button
              testID="marketplace.detail.retry"
              label="Thử tải lại"
              variant="outline"
              onPress={() => void detailQuery.refetch()}
            />
          </VStack>
        ) : detail ? (
          <VStack gap="md">
            <ListingPhotosCard detail={detail} onExpiredMedia={() => void detailQuery.refetch()} />
            <DetailOverviewCard detail={detail} />
            <ConditionReportCard detail={detail} />
            <BuyerCheckoutSection
              detail={detail}
              isAuthenticated={Boolean(user)}
              createdSale={createdSale}
              checkedPayment={checkedPayment}
              buyError={buyError}
              paymentCheckError={paymentCheckError}
              isPurchasing={purchaseMutation.isPending}
              isCheckingPayment={checkPaymentMutation.isPending}
              onBuy={() => purchaseMutation.mutate(detail)}
              onReopenVnpay={() => setModalPaymentUrl(createdSale?.paymentLink?.paymentUrl ?? null)}
              onCheckPayment={() => {
                const code = createdSale?.paymentLink?.transactionCode;
                if (code) {
                  checkPaymentMutation.mutate(code);
                }
              }}
            />
          </VStack>
        ) : null}
      </VStack>

      <VnpayCheckoutModal
        visible={modalPaymentUrl !== null}
        paymentUrl={modalPaymentUrl}
        title="Thanh toán ký gửi VNPay"
        onVerifyReturn={verifyVnpayReturn}
        onCompleted={async (result) => {
          if (result.success && createdSale) {
            await updatePurchaseStatus(createdSale.id, ConsignmentSaleStatus.AWAITING_HANDOVER);
            void queryClient.invalidateQueries({ queryKey: filmLinkQueryKeys.marketplace.all });
          }
        }}
        onRefreshStatus={async () => {
          const code = createdSale?.paymentLink?.transactionCode;
          if (code) {
            await checkPaymentMutation.mutateAsync(code);
          }
        }}
        onClose={() => setModalPaymentUrl(null)}
      />
    </Screen>
  );
}
