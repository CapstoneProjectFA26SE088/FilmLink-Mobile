import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  type ConsignmentListingDetailResponse,
  type ConsignmentSaleResponse,
  createConsignmentPurchase,
  fetchConsignmentListingDetail,
  fetchPaymentByCode,
  filmLinkQueryKeys,
  type PaymentResponse,
  SIGNED_URL_STALE_TIME_MS,
} from '@/shared/api';
import { ConsignmentHandoverMethod, ConsignmentPaymentMethod, ErrorCode } from '@/shared/domain';
import { hasErrorCode } from '@/shared/lib';

export function parseListingId(raw: string | undefined): number | null {
  if (!raw) {
    return null;
  }
  const parsed = Number(raw);
  return Number.isInteger(parsed) && parsed > 0 ? parsed : null;
}

export function isTerminalPurchaseError(error: unknown): boolean {
  return (
    hasErrorCode(error, ErrorCode.CONSIGNMENT_LISTING_UNAVAILABLE) ||
    hasErrorCode(error, ErrorCode.CONSIGNMENT_SELF_PURCHASE_FORBIDDEN) ||
    hasErrorCode(error, ErrorCode.CONSIGNMENT_LISTING_NOT_FOUND) ||
    hasErrorCode(error, ErrorCode.VALIDATION_ERROR)
  );
}

export function useListingDetailQueries({
  listingId,
  hasCreatedSale,
  idempotencyKey,
  onPurchaseSuccess,
  onPurchaseError,
  onPaymentChecked,
  onPaymentCheckError,
}: {
  readonly listingId: number | null;
  readonly hasCreatedSale: boolean;
  readonly idempotencyKey: string;
  readonly onPurchaseSuccess: (
    sale: ConsignmentSaleResponse,
    targetListing: ConsignmentListingDetailResponse,
  ) => Promise<void>;
  readonly onPurchaseError: (error: unknown) => void;
  readonly onPaymentChecked: (payment: PaymentResponse) => Promise<void>;
  readonly onPaymentCheckError: (error: unknown) => void;
}) {
  const queryClient = useQueryClient();

  const detailQuery = useQuery({
    queryKey: filmLinkQueryKeys.marketplace.detail(listingId ?? 0),
    queryFn: () => fetchConsignmentListingDetail(listingId ?? 0),
    enabled: listingId !== null && !hasCreatedSale,
    staleTime: SIGNED_URL_STALE_TIME_MS,
  });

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
      await onPurchaseSuccess(sale, targetListing);
      invalidateCatalogLists();
    },
    onError: (error) => {
      onPurchaseError(error);
      if (isTerminalPurchaseError(error)) {
        invalidateCatalogLists();
      }
    },
  });

  const checkPaymentMutation = useMutation({
    mutationFn: (transactionCode: string) => fetchPaymentByCode(transactionCode),
    onSuccess: onPaymentChecked,
    onError: onPaymentCheckError,
  });

  return { detailQuery, purchaseMutation, checkPaymentMutation };
}
