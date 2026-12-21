import { useState } from 'react';
import type { PendingOfferResponse, PriceOfferResponse } from '@/shared/api';
import { ErrorCode, PriceOfferParty } from '@/shared/domain';
import { formatDateTimeVn, formatVnd, hasErrorCode } from '@/shared/lib';
import { Alert, Badge, Button, Card, HStack, Text, VStack } from '@/shared/ui';
import { computeEstimatedOfferSplit, getOfferDeadlineState } from '../model/marketplace';
import { usePayoutAccountQuery } from '../queries/useConsignmentMineQueries';
import { getDeadlineBadgeTone } from './ConsignmentLiveListParts';
import { SellerCounterOfferForm, SellerRejectOfferForm } from './SellerOfferForms';

function SellerPayoutStatusBanner({
  onConfigurePayout,
}: {
  readonly onConfigurePayout?: () => void;
}) {
  const payoutQuery = usePayoutAccountQuery();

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

export function SellerOfferBox({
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
