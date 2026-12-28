import { useQuery } from '@tanstack/react-query';
import { router } from 'expo-router';
import { useState } from 'react';
import { Modal, ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import {
  filmLinkApi,
  filmLinkQueryKeys,
  type PaymentRecordStatus,
  type PhotographerTransactionResponse,
} from '@/shared/api';
import {
  authStore,
  getTransactionStatusMeta,
  mapTransactionApiError,
  PAYMENT_METHOD_LABELS,
  type PaymentMethod,
  PHOTOGRAPHER_TRANSACTION_TYPE_LABELS,
  PHOTOGRAPHER_TRANSACTION_TYPE_ORDER,
  type PhotographerTransactionType,
  resolveTransactionDateRange,
  TRANSACTION_PERIOD_OPTIONS,
  type TransactionPeriodPreset,
} from '@/shared/domain';
import { formatDateTimeVn, formatVnd, useStore } from '@/shared/lib';
import { useTheme } from '@/shared/theme';
import {
  Alert,
  Badge,
  Button,
  Card,
  CardPressArea,
  EmptyState,
  FilterChipGroup,
  HStack,
  Icon,
  IconButton,
  Text,
  VStack,
} from '@/shared/ui';

export type MyTransactionsModalProps = {
  readonly visible: boolean;
  readonly onClose: () => void;
};

const TYPE_FILTER_OPTIONS: readonly {
  readonly value: 'ALL' | PhotographerTransactionType;
  readonly label: string;
}[] = [
  { value: 'ALL', label: 'Tất cả' },
  ...PHOTOGRAPHER_TRANSACTION_TYPE_ORDER.map((value) => ({
    value,
    label: PHOTOGRAPHER_TRANSACTION_TYPE_LABELS[value],
  })),
];

const STATUS_FILTER_OPTIONS: readonly {
  readonly value: 'ALL' | PaymentRecordStatus;
  readonly label: string;
}[] = [
  { value: 'ALL', label: 'Tất cả' },
  { value: 'SUCCEEDED', label: 'Thành công' },
  { value: 'PENDING', label: 'Đang chờ' },
  { value: 'FAILED', label: 'Thất bại' },
  { value: 'CANCELLED', label: 'Đã hủy' },
];

function formatMethodLabel(method: string): string {
  if (method === 'VNPAY') {
    return 'VNPay';
  }
  if (method === 'BANK_TRANSFER') {
    return 'Chuyển khoản';
  }
  return PAYMENT_METHOD_LABELS[method as PaymentMethod] ?? method;
}

function TransactionRowCard({
  item,
  onOpenOrder,
}: {
  readonly item: PhotographerTransactionResponse;
  readonly onOpenOrder: (orderId: number) => void;
}) {
  const statusMeta = getTransactionStatusMeta(item.status);
  const isIncoming = item.direction === 'IN' || item.direction === 'CREDIT';
  const amountPrefix = isIncoming ? '+' : '-';
  const isOrderRef = item.reference.kind === 'SERVICE_ORDER';

  const body = (
    <VStack gap="xs">
      <HStack justify="between" align="center" gap="xs" className="flex-wrap">
        <Text variant="secondary" className="flex-1 min-w-0 font-semibold">
          {PHOTOGRAPHER_TRANSACTION_TYPE_LABELS[item.type]}
        </Text>
        <Badge label={statusMeta.label} tone={statusMeta.tone} />
      </HStack>
      <HStack justify="between" align="center" gap="xs" className="flex-wrap">
        <Text variant="caption" tone="muted" mono>
          {item.reference.code} · {formatMethodLabel(item.method)}
        </Text>
        <Text variant="secondary" tone={isIncoming ? 'success' : 'brand'} tabularNums>
          {`${amountPrefix}${formatVnd(item.amountVnd)}`}
        </Text>
      </HStack>
      {item.description ? (
        <Text variant="caption" tone="secondary" numberOfLines={2}>
          {item.description}
        </Text>
      ) : null}
      <HStack justify="between" align="center" gap="xs">
        <Text variant="caption" tone="muted">
          {formatDateTimeVn(item.occurredAt)}
        </Text>
        {isOrderRef ? (
          <Text variant="caption" tone="brand">
            Xem đơn
          </Text>
        ) : null}
      </HStack>
    </VStack>
  );

  return (
    <Card tone="muted" className="p-3">
      {isOrderRef ? (
        <CardPressArea
          testID={`my-transactions.item.${item.id}`}
          accessibilityLabel={`Xem đơn ${item.reference.code}`}
          onPress={() => onOpenOrder(item.reference.id)}
        >
          {body}
        </CardPressArea>
      ) : (
        <View testID={`my-transactions.item.${item.id}`}>{body}</View>
      )}
    </Card>
  );
}

function TransactionSummaryCard({
  totalPaidVnd,
  totalRefundedVnd,
  totalCancellationFeesVnd,
}: {
  readonly totalPaidVnd: number;
  readonly totalRefundedVnd: number;
  readonly totalCancellationFeesVnd: number;
}) {
  return (
    <Card testID="my-transactions.summary" tone="hero">
      <VStack gap="xs">
        <Text variant="secondary" className="font-semibold">
          Tổng hợp dòng tiền
        </Text>
        <HStack justify="between" align="center" gap="sm" className="flex-wrap">
          <VStack gap="none" className="min-w-0 flex-1">
            <Text variant="caption" tone="muted">
              Tổng đã thanh toán
            </Text>
            <Text variant="heading" tone="brand" tabularNums>
              {formatVnd(totalPaidVnd)}
            </Text>
          </VStack>
          <VStack gap="none" className="min-w-0 flex-1">
            <Text variant="caption" tone="muted">
              Tổng đã hoàn
            </Text>
            <Text variant="heading" tone="success" tabularNums>
              {formatVnd(totalRefundedVnd)}
            </Text>
          </VStack>
        </HStack>
        <Text variant="caption" tone="secondary" tabularNums>
          {`Phí hủy tham khảo: ${formatVnd(totalCancellationFeesVnd)}`}
        </Text>
      </VStack>
    </Card>
  );
}

function MyTransactionsModalContent({ onClose }: { readonly onClose: () => void }) {
  const { palette } = useTheme();
  const insets = useSafeAreaInsets();
  const isAuthenticated = useStore(authStore, (state) => state.isAuthenticated);
  const [period, setPeriod] = useState<TransactionPeriodPreset>('ALL');
  const [typeFilter, setTypeFilter] = useState<'ALL' | PhotographerTransactionType>('ALL');
  const [statusFilter, setStatusFilter] = useState<'ALL' | PaymentRecordStatus>('ALL');
  const [page, setPage] = useState(0);

  const dateRange = resolveTransactionDateRange(period);
  const listParams = {
    ...(dateRange.from ? { from: dateRange.from } : {}),
    ...(dateRange.to ? { to: dateRange.to } : {}),
    ...(typeFilter !== 'ALL' ? { type: typeFilter } : {}),
    ...(statusFilter !== 'ALL' ? { status: statusFilter } : {}),
    page,
    size: 20,
  };

  const summaryQuery = useQuery({
    queryKey: filmLinkQueryKeys.transactions.summary(dateRange),
    queryFn: () => filmLinkApi.fetchMyTransactionSummary(dateRange),
    enabled: isAuthenticated,
  });

  const listQuery = useQuery({
    queryKey: filmLinkQueryKeys.transactions.list(listParams),
    queryFn: () => filmLinkApi.fetchMyTransactions(listParams),
    enabled: isAuthenticated,
  });

  const transactions = listQuery.data?.content ?? [];
  const totalPages = listQuery.data?.totalPages ?? 0;

  const handleOpenOrder = (orderId: number) => {
    onClose();
    router.push({ pathname: '/orders/[orderId]', params: { orderId: String(orderId) } });
  };

  const handleRetry = () => {
    void summaryQuery.refetch();
    void listQuery.refetch();
  };

  return (
    <View
      testID="my-transactions.modal"
      className="flex-1"
      style={{ backgroundColor: palette.background, paddingTop: insets.top }}
    >
      <View
        className="border-b px-4 py-3"
        style={{ borderColor: palette.border, backgroundColor: palette.surface }}
      >
        <HStack justify="between" align="center" gap="sm">
          <VStack gap="none" className="min-w-0 flex-1">
            <Text variant="heading">Lịch sử giao dịch</Text>
            <Text variant="caption" tone="muted" numberOfLines={1}>
              Thanh toán, hoàn tiền & phí hủy của bạn
            </Text>
          </VStack>
          <IconButton
            testID="my-transactions.close"
            icon="close-outline"
            accessibilityLabel="Đóng lịch sử giao dịch"
            onPress={onClose}
          />
        </HStack>
      </View>

      <ScrollView
        className="flex-1 px-4 py-4"
        contentContainerStyle={{ paddingBottom: insets.bottom + 24 }}
      >
        <VStack gap="md" className="w-full max-w-lg self-center">
          <FilterChipGroup
            testIDPrefix="my-transactions.period"
            options={TRANSACTION_PERIOD_OPTIONS}
            value={period}
            onChange={(next) => {
              setPeriod(next);
              setPage(0);
            }}
          />

          {summaryQuery.data ? (
            <TransactionSummaryCard
              totalPaidVnd={summaryQuery.data.totalPaidVnd}
              totalRefundedVnd={summaryQuery.data.totalRefundedVnd}
              totalCancellationFeesVnd={summaryQuery.data.totalCancellationFeesVnd}
            />
          ) : null}

          <VStack gap="xs">
            <Text variant="caption" tone="muted">
              Loại giao dịch
            </Text>
            <FilterChipGroup
              testIDPrefix="my-transactions.type"
              options={TYPE_FILTER_OPTIONS}
              value={typeFilter}
              onChange={(next) => {
                setTypeFilter(next);
                setPage(0);
              }}
            />
          </VStack>

          <VStack gap="xs">
            <Text variant="caption" tone="muted">
              Trạng thái
            </Text>
            <FilterChipGroup
              testIDPrefix="my-transactions.status"
              options={STATUS_FILTER_OPTIONS}
              value={statusFilter}
              onChange={(next) => {
                setStatusFilter(next);
                setPage(0);
              }}
            />
          </VStack>

          {listQuery.isLoading ? (
            <Card testID="my-transactions.loading" tone="muted">
              <Text variant="secondary" tone="muted">
                Đang tải lịch sử giao dịch...
              </Text>
            </Card>
          ) : null}

          {listQuery.isError || summaryQuery.isError ? (
            <VStack gap="sm">
              <Alert
                testID="my-transactions.error"
                tone="danger"
                message={mapTransactionApiError(listQuery.error ?? summaryQuery.error)}
              />
              <Button
                testID="my-transactions.retry"
                label="Thử lại"
                variant="outline"
                size="sm"
                onPress={handleRetry}
              />
            </VStack>
          ) : null}

          {!listQuery.isLoading && !listQuery.isError && transactions.length === 0 ? (
            <EmptyState
              testID="my-transactions.empty"
              title="Chưa có giao dịch nào"
              description="Các giao dịch thanh toán đơn dịch vụ, hoàn tiền và mua thiết bị ký gửi sẽ hiển thị tại đây."
              icon={<Icon name="wallet-outline" size="xl" tone="muted" />}
            />
          ) : null}

          {transactions.map((item) => (
            <TransactionRowCard key={item.id} item={item} onOpenOrder={handleOpenOrder} />
          ))}

          {totalPages > 1 ? (
            <HStack justify="between" align="center" gap="sm">
              <Button
                testID="my-transactions.prev-page"
                label="Trang trước"
                size="sm"
                variant="outline"
                disabled={page === 0}
                onPress={() => setPage((prev) => Math.max(0, prev - 1))}
              />
              <Text variant="caption" tone="muted">
                {`Trang ${page + 1}/${totalPages}`}
              </Text>
              <Button
                testID="my-transactions.next-page"
                label="Trang sau"
                size="sm"
                variant="outline"
                disabled={!listQuery.data?.hasNext}
                onPress={() => setPage((prev) => prev + 1)}
              />
            </HStack>
          ) : null}
        </VStack>
      </ScrollView>
    </View>
  );
}

export function MyTransactionsModal({ visible, onClose }: MyTransactionsModalProps) {
  return (
    <Modal visible={visible} animationType="slide" onRequestClose={onClose}>
      {visible ? <MyTransactionsModalContent onClose={onClose} /> : null}
    </Modal>
  );
}
