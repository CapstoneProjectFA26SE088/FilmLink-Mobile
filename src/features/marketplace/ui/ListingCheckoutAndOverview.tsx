import { router } from 'expo-router';
import type { ReactElement } from 'react';
import type {
  ConsignmentListingDetailResponse,
  ConsignmentSaleResponse,
  PaymentResponse,
} from '@/shared/api';
import { ConsignmentSaleStatus } from '@/shared/domain';
import { formatDateTimeVn, formatDateVn, formatVnd } from '@/shared/lib';
import { Alert, Badge, Button, Card, HStack, Text, VStack } from '@/shared/ui';
import {
  getConditionGradeLabel,
  getItemTypeLabel,
  getSaleStatusLabel,
  mapConsignmentApiError,
} from '../model/marketplace';
import { ConditionReportCard, ListingPhotosCard } from './ListingConditionAndGallery';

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

export function ListingDetailContent({
  detail,
  isSecondaryReady,
  isAuthenticated,
  createdSale,
  checkedPayment,
  buyError,
  paymentCheckError,
  isPurchasing,
  isCheckingPayment,
  onExpiredMedia,
  onBuy,
  onReopenVnpay,
  onCheckPayment,
}: {
  readonly detail: ConsignmentListingDetailResponse;
  readonly isSecondaryReady: boolean;
  readonly isAuthenticated: boolean;
  readonly createdSale: ConsignmentSaleResponse | null;
  readonly checkedPayment: PaymentResponse | null;
  readonly buyError: string | null;
  readonly paymentCheckError: string | null;
  readonly isPurchasing: boolean;
  readonly isCheckingPayment: boolean;
  readonly onExpiredMedia: () => void;
  readonly onBuy: () => void;
  readonly onReopenVnpay: () => void;
  readonly onCheckPayment: () => void;
}) {
  return (
    <VStack gap="md">
      <ListingPhotosCard detail={detail} onExpiredMedia={onExpiredMedia} />
      <DetailOverviewCard detail={detail} />
      {isSecondaryReady ? (
        <>
          <ConditionReportCard detail={detail} />
          <BuyerCheckoutSection
            detail={detail}
            isAuthenticated={isAuthenticated}
            createdSale={createdSale}
            checkedPayment={checkedPayment}
            buyError={buyError}
            paymentCheckError={paymentCheckError}
            isPurchasing={isPurchasing}
            isCheckingPayment={isCheckingPayment}
            onBuy={onBuy}
            onReopenVnpay={onReopenVnpay}
            onCheckPayment={onCheckPayment}
          />
        </>
      ) : (
        <Card tone="muted">
          <Text variant="caption" tone="muted">
            Đang chuẩn bị biên bản kiểm định...
          </Text>
        </Card>
      )}
    </VStack>
  );
}

export function resolveListingDetailStateView({
  isPending,
  isError,
  detail,
  hasCreatedSale,
  error,
  onRetry,
  children,
}: {
  readonly isPending: boolean;
  readonly isError: boolean;
  readonly detail: ConsignmentListingDetailResponse | undefined;
  readonly hasCreatedSale: boolean;
  readonly error: unknown;
  readonly onRetry: () => void;
  readonly children: ReactElement | null;
}) {
  if (isPending && !detail) {
    return (
      <Card testID="marketplace.detail.loading">
        <Text variant="secondary" tone="muted">
          Đang tải thông tin thiết bị và biên bản kiểm định...
        </Text>
      </Card>
    );
  }
  if (isError && !detail && !hasCreatedSale) {
    return (
      <VStack gap="sm">
        <Alert
          testID="marketplace.detail.error"
          tone="danger"
          message={mapConsignmentApiError(error)}
        />
        <Button
          testID="marketplace.detail.retry"
          label="Thử tải lại"
          variant="outline"
          onPress={onRetry}
        />
      </VStack>
    );
  }
  return children;
}
