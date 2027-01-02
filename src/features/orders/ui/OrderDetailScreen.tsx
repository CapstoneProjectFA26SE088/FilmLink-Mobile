import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { ORDER_STALE_TIME_MS } from '@/shared/api';
import {
  authStore,
  type OrderActionDraft,
  OrderActionDraftSchema,
  ServiceOrderStatus,
  setPendingReorderSeed,
} from '@/shared/domain';
import { useDraftPersistence, useRefreshOnFocus, useScreenIsFocused } from '@/shared/hooks';
import { firstRouteParam, type RawRouteParam, useStore } from '@/shared/lib';
import { DraftRecoveryBanner, Screen, VStack } from '@/shared/ui';
import { MyComplaintsModal } from '@/shared/widgets';
import { parseOrderIdParam } from '../model/orders';
import { buildReorderSeedFromOrderDetail, canReorderServiceOrder } from '../model/reorder';
import { useOrderDetailQuery } from '../queries/useOrderActionMutations';
import { OrderComplaintModal } from './OrderComplaintModal';
import { OrderDetailContent } from './OrderDetailContent';
import {
  OrderDetailActionsCard,
  OrderDetailHeader,
  OrderDetailStateAlerts,
  OrderDetailSummaryCard,
} from './OrderDetailParts';

const INITIAL_ORDER_ACTION_DRAFT: OrderActionDraft = {
  activeOrderId: null,
  cancelReason: '',
};

function isOrderActionDraftEmpty(draft: OrderActionDraft): boolean {
  return draft.activeOrderId === null && draft.cancelReason.trim().length === 0;
}

function isDraftApplicable(draftOrderId: number | null, currentOrderId: number | null): boolean {
  return currentOrderId !== null && (draftOrderId === null || draftOrderId === currentOrderId);
}

export function OrderDetailScreen() {
  const params = useLocalSearchParams<{ orderId?: RawRouteParam }>();
  const orderId = parseOrderIdParam(firstRouteParam(params.orderId));
  const user = useStore(authStore, (state) => state.user);
  const isAuthenticated = useStore(authStore, (state) => state.isAuthenticated);
  const isFocused = useScreenIsFocused();

  const [isCancelOpen, setIsCancelOpen] = useState(false);
  const [settlementStartedAtMs, setSettlementStartedAtMs] = useState<number | null>(null);
  const [paymentNotice, setPaymentNotice] = useState<{
    readonly isSuccess: boolean;
    readonly message: string;
  } | null>(null);
  const [complaintModalOpen, setComplaintModalOpen] = useState(false);
  const [myComplaintsOpen, setMyComplaintsOpen] = useState(false);
  const [selectedComplaintId, setSelectedComplaintId] = useState<number | null>(null);

  const actionDraftState = useDraftPersistence<OrderActionDraft>({
    flowKey: 'orders_action_draft',
    accountId: user?.id ?? null,
    schema: OrderActionDraftSchema,
    initialDraft: INITIAL_ORDER_ACTION_DRAFT,
    isEmpty: isOrderActionDraftEmpty,
  });

  const detailQuery = useOrderDetailQuery({
    orderId: orderId ?? 0,
    fallbackStatus: ServiceOrderStatus.IN_PROCESSING,
    enabled: isAuthenticated && orderId !== null,
    settlementStartedAtMs,
    isFocused,
  });

  useRefreshOnFocus(
    () => {
      if (isAuthenticated && orderId !== null && detailQuery.isStale) {
        void detailQuery.refetch();
      }
    },
    { minIntervalMs: ORDER_STALE_TIME_MS },
  );

  const detail = detailQuery.data;
  const draftMatchesOrder = isDraftApplicable(actionDraftState.draft.activeOrderId, orderId);
  const refetchDetail = () => {
    if (orderId !== null) {
      void detailQuery.refetch();
    }
  };
  const closeCancelAndClearDraft = () => {
    setIsCancelOpen(false);
    void actionDraftState.clearDraft();
  };
  const handleRestoreDraft = () => {
    const restored = actionDraftState.restoreDraft();
    if (restored && isDraftApplicable(restored.activeOrderId, orderId)) {
      setIsCancelOpen(true);
    }
  };
  const complaintOrder = detail
    ? { id: detail.id, orderCode: detail.orderCode, labName: detail.lab?.labName ?? null }
    : null;

  const handleReorder = () => {
    if (!detail) {
      return;
    }
    const seed = buildReorderSeedFromOrderDetail(detail);
    if (!seed) {
      return;
    }
    setPendingReorderSeed(seed);
    router.push({
      pathname: '/(tabs)/services',
      params: {
        tab: 'booking',
        labId: String(seed.labId),
        reorder: String(detail.id),
      },
    });
  };

  return (
    <>
      <Screen
        testID="orders.detail.screen"
        scroll
        edges="top"
        refreshing={detailQuery.isRefetching}
        onRefresh={refetchDetail}
      >
        <VStack gap="md">
          <OrderDetailHeader
            orderId={orderId}
            orderCode={detail?.orderCode}
            labName={detail?.lab?.labName}
            onRefresh={refetchDetail}
          />
          <DraftRecoveryBanner
            testID="orders.action.draft-recovery"
            visible={actionDraftState.hasRecoverableDraft && draftMatchesOrder}
            pendingRetry={actionDraftState.pendingRetry}
            lastErrorDetail={actionDraftState.lastErrorDetail}
            lastSavedAt={actionDraftState.lastSavedAt}
            onRestore={handleRestoreDraft}
            onDiscard={() => void actionDraftState.clearDraft()}
          />
          <OrderDetailStateAlerts
            orderId={orderId}
            isLoading={detailQuery.isLoading}
            isError={detailQuery.isError}
            error={detailQuery.error}
            onRetry={refetchDetail}
          />
          {detail ? (
            <VStack gap="md">
              <OrderDetailSummaryCard
                detail={detail}
                isFetching={detailQuery.isFetching}
                dataUpdatedAt={detailQuery.dataUpdatedAt}
              />
              <OrderDetailActionsCard
                detail={detail}
                isCancelOpen={isCancelOpen}
                cancelReason={draftMatchesOrder ? actionDraftState.draft.cancelReason : ''}
                paymentNotice={paymentNotice}
                onResetPaymentNotice={() => setPaymentNotice(null)}
                onPaymentNotice={setPaymentNotice}
                onStartSettlementPoll={() => setSettlementStartedAtMs(Date.now())}
                onOpenCancel={() => {
                  setIsCancelOpen(true);
                  actionDraftState.updateDraft((prev) => ({
                    activeOrderId: detail.id,
                    cancelReason: prev.activeOrderId === detail.id ? prev.cancelReason : '',
                  }));
                }}
                onCloseCancel={closeCancelAndClearDraft}
                onChangeCancelReason={(cancelReason) => {
                  actionDraftState.updateDraft({ activeOrderId: detail.id, cancelReason });
                }}
                onCancelSuccess={closeCancelAndClearDraft}
                onOpenComplaint={() => setComplaintModalOpen(true)}
                canReorder={canReorderServiceOrder(detail)}
                onReorder={handleReorder}
              />
              <OrderDetailContent
                orderId={detail.id}
                detail={detail}
                onRefreshSignedUrls={refetchDetail}
              />
            </VStack>
          ) : null}
        </VStack>
      </Screen>
      <OrderComplaintModal
        visible={complaintModalOpen}
        order={complaintOrder}
        onClose={() => setComplaintModalOpen(false)}
        onSubmitted={(complaint) => {
          setComplaintModalOpen(false);
          setSelectedComplaintId(complaint.id);
          setMyComplaintsOpen(true);
        }}
      />
      <MyComplaintsModal
        visible={myComplaintsOpen}
        initialComplaintId={selectedComplaintId}
        onClose={() => {
          setMyComplaintsOpen(false);
          setSelectedComplaintId(null);
        }}
      />
    </>
  );
}
