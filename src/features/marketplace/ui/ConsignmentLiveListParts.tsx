import type { ReactNode } from 'react';
import { ConsignmentItemStatus, ConsignmentSaleStatus, PriceOfferStatus } from '@/shared/domain';
import { type BadgeTone, Button, HStack, Text, VStack } from '@/shared/ui';

export function getPriceOfferStatusTone(status: PriceOfferStatus): BadgeTone {
  switch (status) {
    case PriceOfferStatus.ACCEPTED:
      return 'success';
    case PriceOfferStatus.PENDING:
      return 'warning';
    case PriceOfferStatus.COUNTERED:
    case PriceOfferStatus.EXPIRED:
      return 'info';
    default:
      return 'danger';
  }
}

export function getItemStatusTone(status: ConsignmentItemStatus): 'warning' | 'success' | 'info' {
  if (status === ConsignmentItemStatus.AWAITING_SELLER_CONFIRMATION) {
    return 'warning';
  }
  if (status === ConsignmentItemStatus.SOLD) {
    return 'success';
  }
  return 'info';
}

export function getBuyerSaleTone(status: ConsignmentSaleStatus): 'success' | 'info' {
  if (
    status === ConsignmentSaleStatus.COMPLETED ||
    status === ConsignmentSaleStatus.AWAITING_HANDOVER
  ) {
    return 'success';
  }
  return 'info';
}

export function getDeadlineBadgeTone(deadline: {
  readonly expired: boolean;
  readonly urgent: boolean;
}): BadgeTone {
  if (deadline.expired) {
    return 'danger';
  }
  return deadline.urgent ? 'warning' : 'info';
}

export function LivePaginationBar({
  testIdPrefix,
  page,
  totalPages,
  onChangePage,
}: {
  readonly testIdPrefix: string;
  readonly page: number;
  readonly totalPages: number;
  readonly onChangePage: (nextPage: number) => void;
}) {
  if (totalPages <= 1) {
    return null;
  }
  return (
    <HStack justify="between" align="center" gap="xs">
      <Button
        testID={`${testIdPrefix}.prev`}
        label="Trang trước"
        size="sm"
        variant="outline"
        disabled={page <= 0}
        onPress={() => onChangePage(Math.max(0, page - 1))}
      />
      <Text variant="caption" tone="muted">
        Trang {page + 1}/{totalPages}
      </Text>
      <Button
        testID={`${testIdPrefix}.next`}
        label="Trang sau"
        size="sm"
        variant="outline"
        disabled={page + 1 >= totalPages}
        onPress={() => onChangePage(page + 1)}
      />
    </HStack>
  );
}

export function LiveListSection({
  isPending,
  isError,
  isEmpty,
  loadingText,
  errorAlert,
  emptyNode,
  paginationTestIdPrefix,
  page,
  totalPages,
  onChangePage,
  children,
}: {
  readonly isPending: boolean;
  readonly isError: boolean;
  readonly isEmpty: boolean;
  readonly loadingText: string;
  readonly errorAlert: ReactNode;
  readonly emptyNode: ReactNode;
  readonly paginationTestIdPrefix: string;
  readonly page: number;
  readonly totalPages: number;
  readonly onChangePage: (nextPage: number) => void;
  readonly children: ReactNode;
}) {
  return (
    <>
      {isPending ? (
        <Text variant="caption" tone="muted">
          {loadingText}
        </Text>
      ) : null}
      {isError ? errorAlert : null}
      {isEmpty ? emptyNode : null}
      {!isEmpty && !isPending && !isError ? <VStack gap="xs">{children}</VStack> : null}
      <LivePaginationBar
        testIdPrefix={paginationTestIdPrefix}
        page={page}
        totalPages={totalPages}
        onChangePage={onChangePage}
      />
    </>
  );
}
