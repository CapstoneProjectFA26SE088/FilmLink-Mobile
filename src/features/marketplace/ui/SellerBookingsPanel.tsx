import { useState } from 'react';
import type { SellerBookingSummaryResponse } from '@/shared/api';
import { ConsignmentBookingStatus } from '@/shared/domain';
import { formatDateTimeVn } from '@/shared/lib';
import { Alert, Badge, Card, FilterChipGroup, HStack, Text, VStack } from '@/shared/ui';
import {
  CONSIGNMENT_BOOKING_STATUS_FILTERS,
  formatConsignmentSlotRange,
  getBookingStatusLabel,
  mapConsignmentApiError,
} from '../model/marketplace';
import {
  useCancelConsignmentBookingMutation,
  useSellerBookingsQuery,
} from '../queries/useConsignmentMineQueries';
import { ConsignmentCancelAction } from './ConsignmentCancelAction';
import { LiveListSection } from './ConsignmentLiveListParts';

function SellerBookingRow({
  booking,
  cancelPending,
  cancelError,
  onCancel,
}: {
  readonly booking: SellerBookingSummaryResponse;
  readonly cancelPending: boolean;
  readonly cancelError: string | null;
  readonly onCancel: (bookingId: number, reason?: string) => void;
}) {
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
        {booking.status === ConsignmentBookingStatus.BOOKED ? (
          <ConsignmentCancelAction
            testIDPrefix={`marketplace.mine.booking-cancel.${booking.id}`}
            triggerLabel="Hủy lịch hẹn"
            confirmTitle="Xác nhận hủy lịch hẹn ký gửi?"
            confirmDescription="Khung giờ sẽ được giải phóng và lịch hẹn chuyển sang đã hủy."
            confirmLabel="Xác nhận hủy"
            isPending={cancelPending}
            errorMessage={cancelError}
            onConfirm={(reason) => onCancel(booking.id, reason)}
          />
        ) : null}
      </VStack>
    </Card>
  );
}

export function SellerBookingsLiveCard() {
  const [page, setPage] = useState(0);
  const [statusFilter, setStatusFilter] = useState<ConsignmentBookingStatus | 'ALL'>('ALL');
  const [cancelNotice, setCancelNotice] = useState<string | null>(null);
  const bookingsQuery = useSellerBookingsQuery(statusFilter, page);
  const cancelMutation = useCancelConsignmentBookingMutation();

  const bookings = bookingsQuery.data?.content ?? [];
  const totalPages = bookingsQuery.data?.totalPages ?? 0;
  const showEmpty = !bookingsQuery.isPending && !bookingsQuery.isError && bookings.length === 0;
  const cancellingId = cancelMutation.variables?.bookingId ?? null;
  const cancelErrorMessage = cancelMutation.isError
    ? mapConsignmentApiError(cancelMutation.error, 'Không thể hủy lịch hẹn ký gửi.')
    : null;

  return (
    <Card testID="marketplace.mine.bookings-card">
      <VStack gap="sm">
        <Text variant="heading">Lịch hẹn ký gửi trên hệ thống</Text>
        {cancelNotice ? (
          <Alert testID="marketplace.mine.bookings-notice" tone="success" message={cancelNotice} />
        ) : null}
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
            <SellerBookingRow
              key={`srv-booking-${booking.id}`}
              booking={booking}
              cancelPending={cancelMutation.isPending && cancellingId === booking.id}
              cancelError={cancellingId === booking.id ? cancelErrorMessage : null}
              onCancel={(bookingId, reason) => {
                setCancelNotice(null);
                cancelMutation.mutate(
                  { bookingId, reason },
                  {
                    onSuccess: (updated) => {
                      setCancelNotice(`Đã hủy lịch hẹn #${updated.bookingCode}.`);
                    },
                  },
                );
              }}
            />
          ))}
        </LiveListSection>
      </VStack>
    </Card>
  );
}
