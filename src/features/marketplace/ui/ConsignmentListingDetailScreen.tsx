import { useQueryClient } from '@tanstack/react-query';
import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import {
  type ConsignmentSaleResponse,
  filmLinkQueryKeys,
  type PaymentResponse,
  verifyVnpayReturn,
} from '@/shared/api';
import { authStore, ConsignmentSaleStatus } from '@/shared/domain';
import { useConsignmentHistory, useDeferredMount, useRefreshOnFocus } from '@/shared/hooks';
import {
  createIdempotencyKey,
  firstRouteParam,
  formatVnd,
  type RawRouteParam,
  shareTextContent,
  useStore,
} from '@/shared/lib';
import { Alert, HStack, IconButton, Screen, Text, VStack } from '@/shared/ui';
import { VnpayCheckoutModal } from '@/shared/widgets';
import { mapConsignmentApiError } from '../model/marketplace';
import {
  isTerminalPurchaseError,
  parseListingId,
  useListingDetailQueries,
} from '../queries/useListingDetailQueries';
import { ListingDetailContent, resolveListingDetailStateView } from './ListingCheckoutAndOverview';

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

  const { detailQuery, purchaseMutation, checkPaymentMutation } = useListingDetailQueries({
    listingId,
    hasCreatedSale: createdSale !== null,
    idempotencyKey,
    onPurchaseSuccess: async (sale, targetListing) => {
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
    },
    onPurchaseError: (error) => {
      setBuyError(mapConsignmentApiError(error, 'Không thể tạo đơn mua thiết bị ký gửi.'));
      if (isTerminalPurchaseError(error)) {
        setIdempotencyKey(createIdempotencyKey());
      }
    },
    onPaymentChecked: async (payment) => {
      setPaymentCheckError(null);
      setCheckedPayment(payment);
      if (payment.status === 'SUCCEEDED' && createdSale) {
        await updatePurchaseStatus(createdSale.id, ConsignmentSaleStatus.AWAITING_HANDOVER);
        void queryClient.invalidateQueries({ queryKey: filmLinkQueryKeys.marketplace.all });
      }
    },
    onPaymentCheckError: (error) => {
      setPaymentCheckError(mapConsignmentApiError(error, 'Không thể kiểm tra trạng thái VNPay.'));
    },
  });

  const detail = detailQuery.data;
  const isSecondaryReady = useDeferredMount(listingId !== null && Boolean(detail));

  useRefreshOnFocus(() =>
    listingId !== null && createdSale === null ? detailQuery.refetch() : undefined,
  );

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
          {detail ? (
            <IconButton
              testID="marketplace.detail.share"
              icon="share-outline"
              accessibilityLabel="Chia sẻ thiết bị ký gửi"
              onPress={() =>
                void shareTextContent({
                  title: detail.title,
                  message: `${detail.title}\n${formatVnd(detail.priceVnd)}${detail.labName ? ` · ${detail.labName}` : ''}`,
                })
              }
            />
          ) : null}
        </HStack>

        {resolveListingDetailStateView({
          isPending: detailQuery.isPending,
          isError: detailQuery.isError,
          detail,
          hasCreatedSale: createdSale !== null,
          error: detailQuery.error,
          onRetry: () => void detailQuery.refetch(),
          children: detail ? (
            <ListingDetailContent
              detail={detail}
              isSecondaryReady={isSecondaryReady}
              isAuthenticated={Boolean(user)}
              createdSale={createdSale}
              checkedPayment={checkedPayment}
              buyError={buyError}
              paymentCheckError={paymentCheckError}
              isPurchasing={purchaseMutation.isPending}
              isCheckingPayment={checkPaymentMutation.isPending}
              onExpiredMedia={() => void detailQuery.refetch()}
              onBuy={() => purchaseMutation.mutate(detail)}
              onReopenVnpay={() => setModalPaymentUrl(createdSale?.paymentLink?.paymentUrl ?? null)}
              onCheckPayment={() => {
                const code = createdSale?.paymentLink?.transactionCode;
                if (code) {
                  checkPaymentMutation.mutate(code);
                }
              }}
            />
          ) : null,
        })}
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
