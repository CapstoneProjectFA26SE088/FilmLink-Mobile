import { router } from 'expo-router';
import { useState } from 'react';
import type { ConsignmentItemOverviewResponse, PendingOfferResponse } from '@/shared/api';
import { type ConsignmentItemStatus, PriceOfferParty } from '@/shared/domain';
import { formatVnd } from '@/shared/lib';
import { Alert, Badge, Button, Card, FilterChipGroup, HStack, Text, VStack } from '@/shared/ui';
import {
  CONSIGNMENT_LIFECYCLE_GROUPS,
  type ConsignmentLifecycleGroup,
  getConsignmentClosingReasonLabel,
  getConsignmentItemStatusLabel,
  getLifecycleGroupStatuses,
  getOfferDeadlineState,
  getSaleStatusLabel,
  getScopedItemStatusFilters,
  mapConsignmentApiError,
} from '../model/marketplace';
import { useSellerItemsQueries } from '../queries/useConsignmentMineQueries';
import { getItemStatusTone, LiveListSection } from './ConsignmentLiveListParts';
import { SellerItemDetailPanel } from './SellerItemDetailPanel';

function SellerItemOfferHint({ offer }: { readonly offer: PendingOfferResponse | null }) {
  if (!offer) {
    return null;
  }
  const deadline = getOfferDeadlineState(offer.responseDueAt);
  const waitingOnLab = offer.offeredByParty === PriceOfferParty.SELLER;
  return (
    <Text variant="caption" tone={waitingOnLab ? 'secondary' : 'brand'}>
      {waitingOnLab ? 'Đã phản đề xuất · Chờ Lab' : 'Chờ phản hồi'} · Vòng {offer.roundNumber}/3:{' '}
      {formatVnd(offer.priceVnd)} ({deadline.remainingLabel})
    </Text>
  );
}

function SellerItemRow({
  item,
  isSelected,
  onToggle,
}: {
  readonly item: ConsignmentItemOverviewResponse;
  readonly isSelected: boolean;
  readonly onToggle: () => void;
}) {
  const labLabel = item.labName ?? `Lab #${item.filmLabId ?? '—'}`;
  const price = item.agreedPriceVnd ?? item.desiredPriceVnd;
  const priceLabel = price != null ? formatVnd(price) : 'Chưa đặt giá';
  const resolvedListingId = item.listingId ?? item.listing?.id ?? null;

  return (
    <Card tone="muted">
      <VStack gap="xs">
        <HStack justify="between" align="center" gap="xs" className="flex-wrap">
          <Text variant="secondary">{item.itemName}</Text>
          <Badge
            label={getConsignmentItemStatusLabel(item.status)}
            tone={getItemStatusTone(item.status)}
          />
        </HStack>
        <Text variant="caption" tone="muted">
          {labLabel} · Giá: {priceLabel}
        </Text>
        <SellerItemOfferHint offer={item.pendingOffer} />
        {item.saleStatus ? (
          <Text variant="caption" tone="secondary">
            Đơn bán: {getSaleStatusLabel(item.saleStatus)}
            {item.sellerPayoutVnd != null ? ` · Chi trả: ${formatVnd(item.sellerPayoutVnd)}` : ''}
          </Text>
        ) : null}
        {item.closingReason ? (
          <Text variant="caption" tone="muted">
            Lý do đóng: {getConsignmentClosingReasonLabel(item.closingReason)}
          </Text>
        ) : null}
        <HStack gap="xs" align="center" className="flex-wrap">
          <Button
            testID={`marketplace.mine.item-detail-btn.${item.id}`}
            label={isSelected ? 'Đang xem chi tiết' : 'Xem kiểm định & đề xuất'}
            size="sm"
            variant="outline"
            onPress={onToggle}
          />
          {resolvedListingId ? (
            <Button
              testID={`marketplace.mine.item-open-listing.${item.id}`}
              label="Xem tin đăng"
              size="sm"
              variant="ghost"
              onPress={() => router.push(`/marketplace/${resolvedListingId}`)}
            />
          ) : null}
        </HStack>
      </VStack>
    </Card>
  );
}

export function SellerItemsLiveCard({
  onConfigurePayout,
}: {
  readonly onConfigurePayout?: () => void;
}) {
  const [page, setPage] = useState(0);
  const [lifecycleGroup, setLifecycleGroup] = useState<ConsignmentLifecycleGroup>('ALL');
  const [statusFilter, setStatusFilter] = useState<ConsignmentItemStatus | 'ALL'>('ALL');
  const [selectedItemId, setSelectedItemId] = useState<number | null>(null);
  const groupStatuses = getLifecycleGroupStatuses(lifecycleGroup);
  const scopedStatusFilters = getScopedItemStatusFilters(lifecycleGroup);

  const { isMultiStatusGroup, pagedItemsQuery, groupedItemsQuery } = useSellerItemsQueries({
    lifecycleGroup,
    statusFilter,
    page,
    groupStatuses,
  });

  const isPending = isMultiStatusGroup ? groupedItemsQuery.isPending : pagedItemsQuery.isPending;
  const isError = isMultiStatusGroup ? groupedItemsQuery.isError : pagedItemsQuery.isError;
  const queryError = isMultiStatusGroup ? groupedItemsQuery.error : pagedItemsQuery.error;
  const items = isMultiStatusGroup
    ? (groupedItemsQuery.data ?? [])
    : (pagedItemsQuery.data?.content ?? []);
  const totalPages = isMultiStatusGroup
    ? items.length > 0
      ? 1
      : 0
    : (pagedItemsQuery.data?.totalPages ?? 0);
  const showEmpty = !isPending && !isError && items.length === 0;

  return (
    <Card testID="marketplace.mine.items-card">
      <VStack gap="sm">
        <Text variant="heading">Thiết bị ký gửi của bạn</Text>
        <FilterChipGroup
          testIDPrefix="marketplace.mine.items-group"
          label="Nhóm quy trình"
          options={CONSIGNMENT_LIFECYCLE_GROUPS.map((group) => ({
            value: group.value,
            label: group.label,
          }))}
          value={lifecycleGroup}
          onChange={(nextGroup) => {
            setLifecycleGroup(nextGroup);
            setStatusFilter('ALL');
            setPage(0);
            setSelectedItemId(null);
          }}
          scrollable
        />
        <FilterChipGroup
          testIDPrefix="marketplace.mine.items-status"
          label="Trạng thái chi tiết"
          options={scopedStatusFilters}
          value={statusFilter}
          onChange={(nextStatus) => {
            setStatusFilter(nextStatus);
            setPage(0);
            setSelectedItemId(null);
          }}
          scrollable
        />
        <LiveListSection
          isPending={isPending}
          isError={isError}
          isEmpty={showEmpty}
          loadingText="Đang tải danh sách thiết bị..."
          errorAlert={
            <Alert
              testID="marketplace.mine.items-error"
              tone="danger"
              message={mapConsignmentApiError(queryError, 'Không thể tải thiết bị ký gửi.')}
            />
          }
          emptyNode={
            <Text testID="marketplace.mine.items-empty" variant="caption" tone="muted">
              Chưa có thiết bị ký gửi nào được ghi nhận.
            </Text>
          }
          paginationTestIdPrefix="marketplace.mine.items-page"
          page={page}
          totalPages={totalPages}
          onChangePage={setPage}
        >
          {items.map((item) => (
            <SellerItemRow
              key={`srv-item-${item.id}`}
              item={item}
              isSelected={selectedItemId === item.id}
              onToggle={() => setSelectedItemId(selectedItemId === item.id ? null : item.id)}
            />
          ))}
        </LiveListSection>

        {selectedItemId !== null ? (
          <SellerItemDetailPanel
            key={selectedItemId}
            itemId={selectedItemId}
            onClose={() => setSelectedItemId(null)}
            onConfigurePayout={onConfigurePayout}
          />
        ) : null}
      </VStack>
    </Card>
  );
}
