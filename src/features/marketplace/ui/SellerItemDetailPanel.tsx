import { useRef, useState } from 'react';
import { Alert, Button, Card, HStack, Text, VStack } from '@/shared/ui';
import { mapConsignmentApiError } from '../model/marketplace';
import { useSellerItemDetailQueries } from '../queries/useConsignmentMineQueries';
import { SellerItemDetailBody } from './SellerItemDetailSections';

export function SellerItemDetailPanel({
  itemId,
  onClose,
  onConfigurePayout,
}: {
  readonly itemId: number;
  readonly onClose?: () => void;
  readonly onConfigurePayout?: () => void;
}) {
  const [acceptError, setAcceptError] = useState<string | null>(null);
  const [acceptedMsg, setAcceptedMsg] = useState<string | null>(null);
  const retriedUrlsRef = useRef<Set<string>>(new Set());

  const {
    detailQuery,
    acceptMutation,
    counterMutation,
    rejectMutation,
    acceptPriceReductionMutation,
    rejectPriceReductionMutation,
    submitExpiryChoiceMutation,
  } = useSellerItemDetailQueries({
    itemId,
    onSuccessMessage: (message) => {
      setAcceptError(null);
      setAcceptedMsg(message);
    },
    onErrorMessage: (message) => {
      setAcceptedMsg(null);
      setAcceptError(message);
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

  const handleRejectPriceReduction = async (
    listingId: number,
    reason?: string,
  ): Promise<boolean> => {
    try {
      await rejectPriceReductionMutation.mutateAsync({ listingId, reason });
      return true;
    } catch {
      return false;
    }
  };

  const handleSubmitExpiryChoice = async (
    listingId: number,
    payload: Parameters<typeof submitExpiryChoiceMutation.mutateAsync>[0]['payload'],
  ): Promise<boolean> => {
    try {
      await submitExpiryChoiceMutation.mutateAsync({ listingId, payload });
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
            isAcceptPending={acceptMutation.isPending || acceptPriceReductionMutation.isPending}
            isCounterPending={counterMutation.isPending}
            isRejectPending={rejectMutation.isPending || rejectPriceReductionMutation.isPending}
            isExpiryPending={submitExpiryChoiceMutation.isPending}
            acceptError={acceptError}
            acceptedMsg={acceptedMsg}
            onAcceptOffer={(offerId) => acceptMutation.mutate(offerId)}
            onCounterOffer={handleCounterOffer}
            onRejectOffer={handleRejectOffer}
            onAcceptPriceReduction={(listingId) => acceptPriceReductionMutation.mutate(listingId)}
            onRejectPriceReduction={handleRejectPriceReduction}
            onSubmitExpiryChoice={handleSubmitExpiryChoice}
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
