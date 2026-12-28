import { useState } from 'react';
import type { PendingOfferResponse, PriceOfferResponse } from '@/shared/api';
import { ErrorCode, PriceOfferParty, type PriceOfferPurpose } from '@/shared/domain';
import { formatDateTimeVn, formatVnd, hasErrorCode } from '@/shared/lib';
import { Alert, Badge, Button, Card, HStack, Text, VStack } from '@/shared/ui';
import {
  computeEstimatedOfferSplit,
  getOfferDeadlineState,
  isPriceReductionOffer,
} from '../model/marketplace';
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

function SellerOfferActionControls({
  offerId,
  listingId,
  isPriceReduction,
  isAcceptPending,
  isCounterPending,
  isRejectPending,
  actionDisabled,
  activeMode,
  onToggleMode,
  onAccept,
  onCounter,
  onReject,
  onAcceptPriceReduction,
  onRejectPriceReduction,
}: {
  readonly offerId: number;
  readonly listingId: number | null;
  readonly isPriceReduction: boolean;
  readonly isAcceptPending: boolean;
  readonly isCounterPending: boolean;
  readonly isRejectPending: boolean;
  readonly actionDisabled: boolean;
  readonly activeMode: 'counter' | 'reject' | null;
  readonly onToggleMode: (mode: 'counter' | 'reject' | null) => void;
  readonly onAccept: (offerId: number) => void;
  readonly onCounter: (
    offerId: number,
    payload: { readonly priceVnd: number; readonly justification: string },
  ) => Promise<boolean>;
  readonly onReject: (offerId: number, reason?: string) => Promise<boolean>;
  readonly onAcceptPriceReduction?: (listingId: number) => void;
  readonly onRejectPriceReduction?: (listingId: number, reason?: string) => Promise<boolean>;
}) {
  const handleRejectSubmit = (id: number, reason?: string) =>
    isPriceReduction && listingId !== null && onRejectPriceReduction
      ? onRejectPriceReduction(listingId, reason)
      : onReject(id, reason);

  return (
    <VStack gap="xs">
      <Alert
        testID="marketplace.mine.item-awaiting-seller"
        tone="warning"
        message="Đề xuất đang chờ bạn phản hồi. Chấp nhận, phản đề xuất hoặc từ chối trước hạn."
      />
      {isPriceReduction && listingId !== null && onAcceptPriceReduction ? (
        <HStack gap="xs" align="center" className="flex-wrap">
          <Button
            testID="marketplace.mine.price-reduction.accept"
            label={isAcceptPending ? 'Đang xác nhận...' : 'Đồng ý giảm giá'}
            size="sm"
            disabled={actionDisabled}
            onPress={() => onAcceptPriceReduction(listingId)}
          />
          <Button
            testID="marketplace.mine.price-reduction.reject"
            label="Từ chối giảm giá"
            size="sm"
            variant={activeMode === 'reject' ? 'secondary' : 'ghost'}
            disabled={actionDisabled}
            onPress={() => onToggleMode(activeMode === 'reject' ? null : 'reject')}
          />
        </HStack>
      ) : (
        <HStack gap="xs" align="center" className="flex-wrap">
          <Button
            testID="marketplace.mine.item-accept-offer"
            label={isAcceptPending ? 'Đang xác nhận...' : 'Chấp nhận đề xuất giá'}
            size="sm"
            disabled={actionDisabled}
            onPress={() => onAccept(offerId)}
          />
          <Button
            testID="marketplace.mine.item-counter-offer"
            label="Đề xuất lại"
            size="sm"
            variant={activeMode === 'counter' ? 'secondary' : 'outline'}
            disabled={actionDisabled}
            onPress={() => onToggleMode(activeMode === 'counter' ? null : 'counter')}
          />
          <Button
            testID="marketplace.mine.item-decline-offer"
            label="Từ chối"
            size="sm"
            variant={activeMode === 'reject' ? 'secondary' : 'ghost'}
            disabled={actionDisabled}
            onPress={() => onToggleMode(activeMode === 'reject' ? null : 'reject')}
          />
        </HStack>
      )}

      {activeMode === 'counter' && !isPriceReduction ? (
        <SellerCounterOfferForm
          offerId={offerId}
          disabled={actionDisabled}
          isPending={isCounterPending}
          onSubmit={onCounter}
          onCancel={() => onToggleMode(null)}
        />
      ) : null}

      {activeMode === 'reject' ? (
        <SellerRejectOfferForm
          offerId={offerId}
          disabled={actionDisabled}
          isPending={isRejectPending}
          onSubmit={handleRejectSubmit}
          onCancel={() => onToggleMode(null)}
        />
      ) : null}
    </VStack>
  );
}

export function SellerOfferBox({
  offer,
  listingId = null,
  isAcceptPending,
  isCounterPending,
  isRejectPending,
  onAccept,
  onCounter,
  onReject,
  onAcceptPriceReduction,
  onRejectPriceReduction,
  onConfigurePayout,
}: {
  readonly offer: PendingOfferResponse | PriceOfferResponse | null;
  readonly listingId?: number | null;
  readonly isAcceptPending: boolean;
  readonly isCounterPending: boolean;
  readonly isRejectPending: boolean;
  readonly onAccept: (offerId: number) => void;
  readonly onCounter: (
    offerId: number,
    payload: { readonly priceVnd: number; readonly justification: string },
  ) => Promise<boolean>;
  readonly onReject: (offerId: number, reason?: string) => Promise<boolean>;
  readonly onAcceptPriceReduction?: (listingId: number) => void;
  readonly onRejectPriceReduction?: (listingId: number, reason?: string) => Promise<boolean>;
  readonly onConfigurePayout?: () => void;
}) {
  const [activeMode, setActiveMode] = useState<'counter' | 'reject' | null>(null);

  if (!offer) {
    return null;
  }
  const split = computeEstimatedOfferSplit(offer.priceVnd);
  const isSellerOffer = offer.offeredByParty === PriceOfferParty.SELLER;
  const isPriceReduction =
    isPriceReductionOffer(offer as { readonly purpose?: PriceOfferPurpose }) &&
    listingId !== null &&
    Boolean(onAcceptPriceReduction);
  const deadline = getOfferDeadlineState(offer.responseDueAt);
  const anyPending = isAcceptPending || isCounterPending || isRejectPending;
  const actionDisabled = anyPending || deadline.expired;
  const headingLabel = isPriceReduction
    ? `Đề xuất giảm giá từ Phòng Lab: ${formatVnd(offer.priceVnd)}`
    : `Đề xuất giá #${offer.id} (Vòng ${offer.roundNumber}/3): ${formatVnd(offer.priceVnd)}`;

  return (
    <Card>
      <VStack gap="xs">
        <HStack justify="between" align="center" gap="xs" className="flex-wrap">
          <Text variant="secondary" tone="brand">
            {headingLabel}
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
          <SellerOfferActionControls
            offerId={offer.id}
            listingId={listingId}
            isPriceReduction={isPriceReduction}
            isAcceptPending={isAcceptPending}
            isCounterPending={isCounterPending}
            isRejectPending={isRejectPending}
            actionDisabled={actionDisabled}
            activeMode={activeMode}
            onToggleMode={setActiveMode}
            onAccept={onAccept}
            onCounter={onCounter}
            onReject={onReject}
            onAcceptPriceReduction={onAcceptPriceReduction}
            onRejectPriceReduction={onRejectPriceReduction}
          />
        )}
      </VStack>
    </Card>
  );
}
