import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  acceptConsignmentOffer,
  acceptConsignmentPriceReduction,
  type ConsignmentExpiryChoiceRequest,
  cancelBuyerConsignmentSale,
  cancelConsignmentBooking,
  counterConsignmentOffer,
  createConsignmentReturnRequest,
  fetchBuyerConsignmentSaleDetail,
  fetchBuyerConsignmentSales,
  fetchMyPayoutAccount,
  fetchMyPayouts,
  fetchPaymentByCode,
  fetchSellerConsignmentBookings,
  fetchSellerConsignmentItemDetail,
  fetchSellerConsignmentItems,
  fetchSellerConsignmentSales,
  filmLinkQueryKeys,
  type MultipartFile,
  rejectConsignmentOffer,
  rejectConsignmentPriceReduction,
  submitConsignmentExpiryChoice,
  updateMyPayoutAccount,
} from '@/shared/api';
import { type ConsignmentBookingStatus, ConsignmentItemStatus } from '@/shared/domain';
import { formatVnd } from '@/shared/lib';
import {
  type ConsignmentLifecycleGroup,
  fetchSellerItemsByStatuses,
  mapConsignmentApiError,
} from '../model/marketplace';

export const CONSIGNMENT_MINE_PAGE_SIZE = 20;
export const CONSIGNMENT_PENDING_OFFERS_LIMIT = 50;

export function usePendingConsignmentOffersQuery() {
  return useQuery({
    queryKey: filmLinkQueryKeys.consignmentPrivate.pendingOffers(),
    queryFn: () =>
      fetchSellerItemsByStatuses(
        [ConsignmentItemStatus.AWAITING_SELLER_CONFIRMATION, ConsignmentItemStatus.NEGOTIATING],
        CONSIGNMENT_PENDING_OFFERS_LIMIT,
      ),
  });
}

export function usePayoutAccountQuery() {
  return useQuery({
    queryKey: filmLinkQueryKeys.payoutAccount.me(),
    queryFn: fetchMyPayoutAccount,
    retry: false,
  });
}

export function useUpdatePayoutAccountMutation({
  onSaved,
}: {
  readonly onSaved: (message: string) => void;
}) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (payload: {
      readonly bankName: string;
      readonly bankAccountNumber: string;
      readonly accountHolderName: string;
    }) => updateMyPayoutAccount(payload),
    onSuccess: (updated) => {
      queryClient.setQueryData(filmLinkQueryKeys.payoutAccount.me(), updated);
      onSaved(`Đã lưu tài khoản ${updated.bankName} (${updated.bankAccountNumber}).`);
    },
  });
}

export function useSellerItemDetailQueries({
  itemId,
  onSuccessMessage,
  onErrorMessage,
}: {
  readonly itemId: number;
  readonly onSuccessMessage: (message: string) => void;
  readonly onErrorMessage: (message: string) => void;
}) {
  const queryClient = useQueryClient();

  const detailQuery = useQuery({
    queryKey: filmLinkQueryKeys.consignmentPrivate.itemDetail(itemId),
    queryFn: () => fetchSellerConsignmentItemDetail(itemId),
  });

  const invalidateConsignment = () => {
    void queryClient.invalidateQueries({ queryKey: filmLinkQueryKeys.consignmentPrivate.all });
    void queryClient.invalidateQueries({ queryKey: filmLinkQueryKeys.marketplace.all });
  };

  const acceptMutation = useMutation({
    mutationFn: (offerId: number) => acceptConsignmentOffer(offerId),
    onSuccess: (offer) => {
      onSuccessMessage(
        `Đã chốt giá ${formatVnd(offer.agreedPriceVnd ?? offer.priceVnd)} · ${offer.itemStatus ?? 'READY_TO_LIST'}.`,
      );
      invalidateConsignment();
    },
    onError: (error) => {
      onErrorMessage(mapConsignmentApiError(error, 'Không thể chấp nhận đề xuất giá.'));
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
      onSuccessMessage(
        `Đã gửi phản đề xuất ${formatVnd(offer.priceVnd)} (Vòng ${offer.roundNumber}/3).`,
      );
      invalidateConsignment();
    },
    onError: (error) => {
      onErrorMessage(mapConsignmentApiError(error, 'Không thể gửi phản đề xuất giá.'));
    },
  });

  const rejectMutation = useMutation({
    mutationFn: ({ offerId, reason }: { readonly offerId: number; readonly reason?: string }) =>
      rejectConsignmentOffer(offerId, reason ? { reason } : undefined),
    onSuccess: (offer) => {
      onSuccessMessage(
        `Đã từ chối đề xuất giá (${offer.itemStatus ?? ConsignmentItemStatus.AWAITING_COLLECTION}).`,
      );
      invalidateConsignment();
    },
    onError: (error) => {
      onErrorMessage(mapConsignmentApiError(error, 'Không thể từ chối đề xuất giá.'));
    },
  });

  const acceptPriceReductionMutation = useMutation({
    mutationFn: (listingId: number) => acceptConsignmentPriceReduction(listingId),
    onSuccess: (offer) => {
      onSuccessMessage(`Đã đồng ý giảm giá tin đăng xuống ${formatVnd(offer.priceVnd)}.`);
      invalidateConsignment();
    },
    onError: (error) => {
      onErrorMessage(mapConsignmentApiError(error, 'Không thể đồng ý đề xuất giảm giá.'));
    },
  });

  const rejectPriceReductionMutation = useMutation({
    mutationFn: ({ listingId, reason }: { readonly listingId: number; readonly reason?: string }) =>
      rejectConsignmentPriceReduction(listingId, reason ? { reason } : undefined),
    onSuccess: () => {
      onSuccessMessage('Đã từ chối đề xuất giảm giá và giữ nguyên giá mở bán hiện tại.');
      invalidateConsignment();
    },
    onError: (error) => {
      onErrorMessage(mapConsignmentApiError(error, 'Không thể từ chối đề xuất giảm giá.'));
    },
  });

  const submitExpiryChoiceMutation = useMutation({
    mutationFn: ({
      listingId,
      payload,
    }: {
      readonly listingId: number;
      readonly payload: ConsignmentExpiryChoiceRequest;
    }) => submitConsignmentExpiryChoice(listingId, payload),
    onSuccess: (_listing, vars) => {
      if (vars.payload.choice === 'EXTEND') {
        onSuccessMessage('Đã gia hạn tin đăng thêm 30 ngày.');
      } else if (vars.payload.choice === 'REDUCE_PRICE') {
        onSuccessMessage('Đã gửi đề xuất giảm giá khi hết hạn tới Phòng Lab.');
      } else {
        onSuccessMessage('Đã gửi yêu cầu thu hồi thiết bị khi tin đăng hết hạn.');
      }
      invalidateConsignment();
    },
    onError: (error) => {
      onErrorMessage(mapConsignmentApiError(error, 'Không thể gửi lựa chọn xử lý hết hạn.'));
    },
  });

  return {
    detailQuery,
    acceptMutation,
    counterMutation,
    rejectMutation,
    acceptPriceReductionMutation,
    rejectPriceReductionMutation,
    submitExpiryChoiceMutation,
  };
}

export function useSellerBookingsQuery(
  statusFilter: ConsignmentBookingStatus | 'ALL',
  page: number,
) {
  const bookingParams =
    statusFilter === 'ALL'
      ? { page, size: CONSIGNMENT_MINE_PAGE_SIZE }
      : { status: statusFilter, page, size: CONSIGNMENT_MINE_PAGE_SIZE };
  return useQuery({
    queryKey: filmLinkQueryKeys.consignmentPrivate.bookings(bookingParams),
    queryFn: () => fetchSellerConsignmentBookings(bookingParams),
  });
}

export function useSellerItemsQueries({
  lifecycleGroup,
  statusFilter,
  page,
  groupStatuses,
}: {
  readonly lifecycleGroup: ConsignmentLifecycleGroup;
  readonly statusFilter: ConsignmentItemStatus | 'ALL';
  readonly page: number;
  readonly groupStatuses: readonly ConsignmentItemStatus[];
}) {
  const isMultiStatusGroup = lifecycleGroup !== 'ALL' && statusFilter === 'ALL';
  const itemParams =
    statusFilter === 'ALL'
      ? { page, size: CONSIGNMENT_MINE_PAGE_SIZE }
      : { status: statusFilter, page, size: CONSIGNMENT_MINE_PAGE_SIZE };

  const pagedItemsQuery = useQuery({
    queryKey: filmLinkQueryKeys.consignmentPrivate.items(itemParams),
    queryFn: () => fetchSellerConsignmentItems(itemParams),
    enabled: !isMultiStatusGroup,
  });

  const groupedItemsQuery = useQuery({
    queryKey: filmLinkQueryKeys.consignmentPrivate.group(lifecycleGroup),
    queryFn: () => fetchSellerItemsByStatuses(groupStatuses, CONSIGNMENT_PENDING_OFFERS_LIMIT),
    enabled: isMultiStatusGroup,
  });

  return { isMultiStatusGroup, pagedItemsQuery, groupedItemsQuery };
}

export function useSellerSalesAndPayoutsQueries(salesPage: number, payoutsPage: number) {
  const salesQuery = useQuery({
    queryKey: filmLinkQueryKeys.consignmentPrivate.sales({
      page: salesPage,
      size: CONSIGNMENT_MINE_PAGE_SIZE,
    }),
    queryFn: () =>
      fetchSellerConsignmentSales({ page: salesPage, size: CONSIGNMENT_MINE_PAGE_SIZE }),
  });
  const payoutsQuery = useQuery({
    queryKey: filmLinkQueryKeys.payouts.mine({
      page: payoutsPage,
      size: CONSIGNMENT_MINE_PAGE_SIZE,
    }),
    queryFn: () => fetchMyPayouts({ page: payoutsPage, size: CONSIGNMENT_MINE_PAGE_SIZE }),
  });
  return { salesQuery, payoutsQuery };
}

export function useBuyerSalesQueries(page: number, selectedSaleId: number | null) {
  const buyerSalesQuery = useQuery({
    queryKey: filmLinkQueryKeys.consignmentPrivate.buyerSales({
      page,
      size: CONSIGNMENT_MINE_PAGE_SIZE,
    }),
    queryFn: () => fetchBuyerConsignmentSales({ page, size: CONSIGNMENT_MINE_PAGE_SIZE }),
  });
  const detailQuery = useQuery({
    queryKey: filmLinkQueryKeys.consignmentPrivate.buyerSaleDetail(selectedSaleId ?? 0),
    queryFn: () => fetchBuyerConsignmentSaleDetail(selectedSaleId ?? 0),
    enabled: selectedSaleId !== null && selectedSaleId > 0,
  });
  return { buyerSalesQuery, detailQuery };
}

export function useCheckConsignmentPaymentByCodeMutation() {
  return useMutation({
    mutationFn: (transactionCode: string) => fetchPaymentByCode(transactionCode),
  });
}

export function useCancelConsignmentBookingMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ bookingId, reason }: { readonly bookingId: number; readonly reason?: string }) =>
      cancelConsignmentBooking(bookingId, reason ? { reason } : undefined),
    onSuccess: async () => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: filmLinkQueryKeys.consignmentPrivate.all }),
        queryClient.invalidateQueries({ queryKey: filmLinkQueryKeys.marketplace.all }),
      ]);
    },
  });
}

export function useCancelBuyerConsignmentSaleMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ saleId, reason }: { readonly saleId: number; readonly reason?: string }) =>
      cancelBuyerConsignmentSale(saleId, reason ? { reason } : undefined),
    onSuccess: async () => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: filmLinkQueryKeys.consignmentPrivate.all }),
        queryClient.invalidateQueries({ queryKey: filmLinkQueryKeys.marketplace.all }),
      ]);
    },
  });
}

export function useCreateConsignmentReturnRequestMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({
      saleId,
      reason,
      photos,
    }: {
      readonly saleId: number;
      readonly reason: string;
      readonly photos: readonly Omit<MultipartFile, 'field'>[];
    }) => createConsignmentReturnRequest(saleId, { reason }, photos),
    onSuccess: async () => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: filmLinkQueryKeys.consignmentPrivate.all }),
        queryClient.invalidateQueries({ queryKey: filmLinkQueryKeys.marketplace.all }),
      ]);
    },
  });
}
