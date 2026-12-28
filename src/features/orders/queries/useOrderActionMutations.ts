import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  filmLinkApi,
  filmLinkQueryKeys,
  ORDER_STALE_TIME_MS,
  resolveOrderDetailPollInterval,
  type ServiceOrderDetailResponse,
} from '@/shared/api';
import { type ScheduleChangeChoice, ServiceOrderStatus } from '@/shared/domain';
import {
  extractEmbeddedOrderPaymentUrl,
  normalizeProblemDetail,
  selectActiveOrderPaymentUrl,
} from '@/shared/lib';

export type ResolvedOrderPaymentUrl = {
  readonly url: string;
  readonly isSandboxSpike: boolean;
};

export async function resolveOrderPaymentCheckoutUrl(
  orderId: number,
  amountVnd: number,
  orderDetail: ServiceOrderDetailResponse | undefined,
): Promise<ResolvedOrderPaymentUrl> {
  if (orderDetail?.status !== ServiceOrderStatus.AWAITING_TOP_UP) {
    const paymentId = orderDetail?.payment?.paymentId;
    if (paymentId && orderDetail?.payment?.status === 'PENDING') {
      const latest = await filmLinkApi.fetchPaymentById(paymentId).catch(() => null);
      if (latest?.status === 'PENDING' && latest.paymentUrl) {
        return { url: latest.paymentUrl, isSandboxSpike: false };
      }
    }
    const embeddedUrl = extractEmbeddedOrderPaymentUrl(orderDetail?.payment);
    if (embeddedUrl) {
      return { url: embeddedUrl, isSandboxSpike: false };
    }
  }
  try {
    const link = await filmLinkApi.createOrderPaymentUrl(orderId);
    return { url: link.paymentUrl, isSandboxSpike: false };
  } catch (error) {
    if (normalizeProblemDetail(error).status !== 404) {
      throw error;
    }
  }
  const orderPayments = await filmLinkApi.fetchPaymentsByOrder(orderId).catch(() => []);
  const linkedUrl = selectActiveOrderPaymentUrl(orderPayments);
  if (linkedUrl) {
    return { url: linkedUrl, isSandboxSpike: false };
  }
  const fallback = await filmLinkApi.createVnpaySandboxUrl({
    amountVnd: Math.max(10_000, amountVnd),
    locale: 'vn',
  });
  return { url: fallback.paymentUrl, isSandboxSpike: true };
}

export function useOrderDetailQuery({
  orderId,
  fallbackStatus,
  enabled,
  settlementStartedAtMs,
  isFocused = true,
}: {
  readonly orderId: number;
  readonly fallbackStatus: ServiceOrderStatus;
  readonly enabled: boolean;
  readonly settlementStartedAtMs: number | null;
  readonly isFocused?: boolean;
}) {
  return useQuery({
    queryKey: filmLinkQueryKeys.orders.detail(orderId),
    queryFn: () => filmLinkApi.fetchServiceOrderDetail(orderId),
    enabled,
    staleTime: ORDER_STALE_TIME_MS,
    refetchInterval: (query) =>
      isFocused
        ? resolveOrderDetailPollInterval({
            status: query.state.data?.status ?? fallbackStatus,
            settlementStartedAtMs,
          })
        : false,
    refetchIntervalInBackground: false,
  });
}

export function useOrderPaymentMutation({
  orderId,
  amountVnd,
  orderDetail,
}: {
  readonly orderId: number;
  readonly amountVnd: number;
  readonly orderDetail: ServiceOrderDetailResponse | undefined;
}) {
  const queryClient = useQueryClient();

  const vnpayMutation = useMutation({
    mutationFn: () => resolveOrderPaymentCheckoutUrl(orderId, amountVnd, orderDetail),
  });

  const refreshOrderPayments = async () => {
    await queryClient.invalidateQueries({ queryKey: filmLinkQueryKeys.orders.all });
    await queryClient.invalidateQueries({ queryKey: filmLinkQueryKeys.payments.byOrder(orderId) });
  };

  return { vnpayMutation, refreshOrderPayments };
}

export function useConfirmReceiptMutation(orderId: number) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: () => filmLinkApi.confirmServiceOrderReceipt(orderId),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: filmLinkQueryKeys.orders.all });
      await queryClient.invalidateQueries({ queryKey: filmLinkQueryKeys.archive.all });
    },
  });
}

export function useOrderCancelQueries({
  orderId,
  isOpen,
  onSuccess,
}: {
  readonly orderId: number;
  readonly isOpen: boolean;
  readonly onSuccess: () => void;
}) {
  const queryClient = useQueryClient();
  const quoteQuery = useQuery({
    queryKey: filmLinkQueryKeys.orders.cancellationQuote(orderId),
    queryFn: () => filmLinkApi.fetchOrderCancellationQuote(orderId),
    enabled: isOpen,
  });
  const cancelMutation = useMutation({
    mutationFn: (trimmedReason: string) =>
      filmLinkApi.cancelServiceOrder(orderId, { reason: trimmedReason }),
    onSuccess: async () => {
      onSuccess();
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: filmLinkQueryKeys.orders.all }),
        queryClient.invalidateQueries({
          queryKey: filmLinkQueryKeys.orders.cancellationQuote(orderId),
        }),
      ]);
    },
  });
  return { quoteQuery, cancelMutation };
}

export function useScheduleChangeMutation({
  orderId,
  onSuccess,
}: {
  readonly orderId: number;
  readonly onSuccess: () => void;
}) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (payload: {
      readonly changeId: number;
      readonly choice: ScheduleChangeChoice;
      readonly note?: string;
    }) =>
      filmLinkApi.answerScheduleChange(orderId, payload.changeId, {
        choice: payload.choice,
        note: payload.note,
      }),
    onSuccess: async () => {
      onSuccess();
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: filmLinkQueryKeys.orders.all }),
        queryClient.invalidateQueries({ queryKey: filmLinkQueryKeys.orders.detail(orderId) }),
      ]);
    },
  });
}

export function useOrderShipmentsQuery(orderId: number, enabled: boolean) {
  return useQuery({
    queryKey: filmLinkQueryKeys.orders.shipments(orderId),
    queryFn: () => filmLinkApi.fetchServiceOrderShipments(orderId),
    enabled: enabled && orderId > 0,
    staleTime: ORDER_STALE_TIME_MS,
  });
}

export function usePayAtLabCollectionMutations(orderId: number) {
  const queryClient = useQueryClient();

  const invalidateCommon = () =>
    Promise.all([
      queryClient.invalidateQueries({ queryKey: filmLinkQueryKeys.orders.all }),
      queryClient.invalidateQueries({ queryKey: filmLinkQueryKeys.orders.detail(orderId) }),
      queryClient.invalidateQueries({ queryKey: filmLinkQueryKeys.transactions.all }),
    ]);

  const confirmMutation = useMutation({
    mutationFn: () => filmLinkApi.confirmPayAtLabCollection(orderId),
    onSuccess: async () => {
      await Promise.all([
        invalidateCommon(),
        queryClient.invalidateQueries({ queryKey: filmLinkQueryKeys.orders.progress(orderId) }),
      ]);
    },
  });

  const disputeMutation = useMutation({
    mutationFn: (reason: string) => filmLinkApi.disputePayAtLabCollection(orderId, { reason }),
    onSuccess: async () => {
      await Promise.all([
        invalidateCommon(),
        queryClient.invalidateQueries({ queryKey: filmLinkQueryKeys.complaints.all }),
      ]);
    },
  });

  return { confirmMutation, disputeMutation };
}
