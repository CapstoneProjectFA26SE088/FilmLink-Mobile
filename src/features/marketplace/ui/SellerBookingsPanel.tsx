import { useState } from 'react';
import type { SellerBookingSummaryResponse } from '@/shared/api';
import type { ConsignmentBookingStatus } from '@/shared/domain';
import { formatDateTimeVn } from '@/shared/lib';
import { Alert, Badge, Card, FilterChipGroup, HStack, Text, VStack } from '@/shared/ui';
import {
  CONSIGNMENT_BOOKING_STATUS_FILTERS,
  formatConsignmentSlotRange,
  getBookingStatusLabel,
  mapConsignmentApiError,
} from '../model/marketplace';
import { useSellerBookingsQuery } from '../queries/useConsignmentMineQueries';
import { LiveListSection } from './ConsignmentLiveListParts';

function SellerBookingRow({ booking }: { readonly booking: SellerBookingSummaryResponse }) {
  const labLabel = booking.labName ?? `Lab #${booking.filmLabId}`;
  return (
    <Card tone="muted">
      <VStack gap="xs">
        <HStack justify="between" align="center" gap="xs" className="flex-wrap">
          <Text variant="secondary">#{booking.bookingCode}</Text>
          <Badge label={getBookingStatusLabel(booking.status)} tone="info" />
        </HStack>
        <Text variant="caption">
          {labLabel} · {booking.itemCount} thiết bị
        </Text>
        <Text variant="caption" tone="muted">
          {formatConsignmentSlotRange(booking.slotStartAt, booking.slotEndAt)} ·{' '}
          {formatDateTimeVn(booking.slotStartAt)}
        </Text>
      </VStack>
    </Card>
  );
}

export function SellerBookingsLiveCard() {
  const [page, setPage] = useState(0);
  const [statusFilter, setStatusFilter] = useState<ConsignmentBookingStatus | 'ALL'>('ALL');
  const bookingsQuery = useSellerBookingsQuery(statusFilter, page);

  const bookings = bookingsQuery.data?.content ?? [];
  const totalPages = bookingsQuery.data?.totalPages ?? 0;
  const showEmpty = !bookingsQuery.isPending && !bookingsQuery.isError && bookings.length === 0;

  return (
    <Card testID="marketplace.mine.bookings-card">
      <VStack gap="sm">
        <Text variant="heading">Lịch hẹn ký gửi trên hệ thống</Text>
        <FilterChipGroup
          testIDPrefix="marketplace.mine.bookings-status"
          label="Trạng thái lịch hẹn"
          options={CONSIGNMENT_BOOKING_STATUS_FILTERS}
          value={statusFilter}
          onChange={(nextStatus) => {
            setStatusFilter(nextStatus);
            setPage(0);
          }}
          scrollable
        />
        <LiveListSection
          isPending={bookingsQuery.isPending}
          isError={bookingsQuery.isError}
          isEmpty={showEmpty}
          loadingText="Đang tải danh sách lịch hẹn..."
          errorAlert={
            <Alert
              testID="marketplace.mine.bookings-error"
              tone="danger"
              message={mapConsignmentApiError(
                bookingsQuery.error,
                'Không thể tải lịch hẹn ký gửi.',
              )}
            />
          }
          emptyNode={
            <Text testID="marketplace.mine.bookings-empty" variant="caption" tone="muted">
              Bạn chưa có lịch hẹn ký gửi nào trên hệ thống.
            </Text>
          }
          paginationTestIdPrefix="marketplace.mine.bookings-page"
          page={page}
          totalPages={totalPages}
          onChangePage={setPage}
        >
          {bookings.map((booking) => (
            <SellerBookingRow key={`srv-booking-${booking.id}`} booking={booking} />
          ))}
        </LiveListSection>
      </VStack>
    </Card>
  );
}
