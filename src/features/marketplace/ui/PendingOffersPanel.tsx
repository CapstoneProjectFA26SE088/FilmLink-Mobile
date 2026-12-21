import { useState } from 'react';
import type { ConsignmentItemOverviewResponse } from '@/shared/api';
import { formatVnd } from '@/shared/lib';
import { Alert, Badge, Button, Card, HStack, Text, VStack } from '@/shared/ui';
import {
  getConditionGradeLabel,
  getConsignmentItemStatusLabel,
  getItemTypeLabel,
  getOfferDeadlineState,
  mapConsignmentApiError,
} from '../model/marketplace';
import { usePendingConsignmentOffersQuery } from '../queries/useConsignmentMineQueries';
import { getDeadlineBadgeTone, getItemStatusTone } from './ConsignmentLiveListParts';
import { SellerItemDetailPanel } from './SellerItemDetailPanel';

function PendingOfferSelectorRow({
  item,
  isSelected,
  onSelect,
}: {
  readonly item: ConsignmentItemOverviewResponse;
  readonly isSelected: boolean;
  readonly onSelect: () => void;
}) {
  const deadline = item.pendingOffer
    ? getOfferDeadlineState(item.pendingOffer.responseDueAt)
    : null;
  const offerPriceSegment = item.pendingOffer
    ? ` · Đề xuất: ${formatVnd(item.pendingOffer.priceVnd)}`
    : '';
  const desiredPriceLabel = item.desiredPriceVnd != null ? formatVnd(item.desiredPriceVnd) : '—';

  return (
    <Card tone={isSelected ? 'elevated' : 'muted'}>
      <VStack gap="xs">
        <HStack justify="between" align="center" gap="xs" className="flex-wrap">
          <Text variant="secondary">{item.itemName}</Text>
          <Badge
            label={deadline ? deadline.remainingLabel : getConsignmentItemStatusLabel(item.status)}
            tone={deadline ? getDeadlineBadgeTone(deadline) : getItemStatusTone(item.status)}
          />
        </HStack>
        <Text variant="caption" tone="muted">
          {getItemTypeLabel(item.itemType)} · {getConditionGradeLabel(item.grade)} ·{' '}
          {item.labName ?? `Lab #${item.filmLabId ?? '—'}`}
        </Text>
        <Text variant="caption">
          Mong muốn: {desiredPriceLabel}
          {offerPriceSegment}
        </Text>
        <Button
          testID={`marketplace.mine.offer-select.${item.id}`}
          label={isSelected ? 'Đang xem & xử lý' : 'Chọn xem & xử lý'}
          size="sm"
          variant={isSelected ? 'secondary' : 'outline'}
          onPress={onSelect}
        />
      </VStack>
    </Card>
  );
}

function PendingOffersBody({
  isPending,
  isError,
  error,
  items,
  effectiveItemId,
  onRetry,
  onSelect,
  onGoToItems,
  onConfigurePayout,
}: {
  readonly isPending: boolean;
  readonly isError: boolean;
  readonly error: unknown;
  readonly items: readonly ConsignmentItemOverviewResponse[];
  readonly effectiveItemId: number | null;
  readonly onRetry: () => void;
  readonly onSelect: (itemId: number) => void;
  readonly onGoToItems?: () => void;
  readonly onConfigurePayout?: () => void;
}) {
  if (isPending) {
    return (
      <Text testID="marketplace.mine.offers-loading" variant="caption" tone="muted">
        Đang tải danh sách đề xuất giá chờ xử lý...
      </Text>
    );
  }

  if (isError) {
    return (
      <VStack gap="xs">
        <Alert
          testID="marketplace.mine.offers-error"
          tone="danger"
          message={mapConsignmentApiError(error, 'Không thể tải danh sách đề xuất giá.')}
        />
        <Button
          testID="marketplace.mine.offers-retry"
          label="Thử lại"
          size="sm"
          variant="outline"
          onPress={onRetry}
        />
      </VStack>
    );
  }

  if (items.length === 0) {
    return (
      <VStack gap="xs">
        <Alert
          testID="marketplace.mine.offers-empty"
          tone="info"
          message="Hiện không có đề xuất giá nào cần phản hồi."
        />
        {onGoToItems ? (
          <Button
            testID="marketplace.mine.offers-go-items"
            label="Xem thiết bị đang gửi"
            size="sm"
            variant="outline"
            onPress={onGoToItems}
          />
        ) : null}
      </VStack>
    );
  }

  return (
    <VStack gap="sm">
      {items.map((item) => (
        <PendingOfferSelectorRow
          key={`offer-item-${item.id}`}
          item={item}
          isSelected={item.id === effectiveItemId}
          onSelect={() => onSelect(item.id)}
        />
      ))}
      {effectiveItemId !== null ? (
        <SellerItemDetailPanel
          key={`offer-detail-${effectiveItemId}`}
          itemId={effectiveItemId}
          onConfigurePayout={onConfigurePayout}
        />
      ) : null}
    </VStack>
  );
}

export function PendingOffersReviewCard({
  onGoToItems,
  onConfigurePayout,
}: {
  readonly onGoToItems?: () => void;
  readonly onConfigurePayout?: () => void;
}) {
  const [selectedItemId, setSelectedItemId] = useState<number | null>(null);
  const pendingQuery = usePendingConsignmentOffersQuery();
  const pendingItems = pendingQuery.data ?? [];
  const effectiveItemId = pendingItems.some((item) => item.id === selectedItemId)
    ? selectedItemId
    : (pendingItems[0]?.id ?? null);

  return (
    <Card testID="marketplace.mine.offers-card">
      <VStack gap="sm">
        <HStack justify="between" align="center" gap="xs" className="flex-wrap">
          <Text variant="heading">Duyệt giá đề xuất</Text>
          {pendingItems.length > 0 ? (
            <Badge label={`${pendingItems.length} thiết bị`} tone="warning" />
          ) : null}
        </HStack>
        <Text variant="caption" tone="muted">
          Tự động tổng hợp các thiết bị đã kiểm định và đang có đề xuất giá chờ phản hồi hoặc đang
          thương lượng.
        </Text>
        <PendingOffersBody
          isPending={pendingQuery.isPending}
          isError={pendingQuery.isError}
          error={pendingQuery.error}
          items={pendingItems}
          effectiveItemId={effectiveItemId}
          onRetry={() => void pendingQuery.refetch()}
          onSelect={setSelectedItemId}
          onGoToItems={onGoToItems}
          onConfigurePayout={onConfigurePayout}
        />
      </VStack>
    </Card>
  );
}
