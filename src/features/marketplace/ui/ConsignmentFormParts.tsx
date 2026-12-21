import type {
  ConsignmentBookingResponse,
  ConsignmentSlotResponse,
  PublicFilmLabSummaryResponse,
} from '@/shared/api';
import { formatDateTimeVn, formatVnd } from '@/shared/lib';
import { Alert, Badge, Button, Card, FilterChipGroup, HStack, Text, VStack } from '@/shared/ui';
import {
  formatConsignmentSlotRange,
  getBookingStatusLabel,
  mapConsignmentApiError,
} from '../model/marketplace';

export function BookingConfirmationCard({
  response,
  labName,
  onToMine,
  onReset,
}: {
  readonly response: ConsignmentBookingResponse;
  readonly labName: string | null;
  readonly onToMine: () => void;
  readonly onReset: () => void;
}) {
  return (
    <Card testID="marketplace.form.confirmation" tone="brand">
      <VStack gap="sm">
        <HStack justify="between" align="center" gap="xs" className="flex-wrap">
          <Text variant="heading">Đã đặt lịch kiểm định ký gửi</Text>
          <Badge label={getBookingStatusLabel(response.status)} tone="success" />
        </HStack>
        <Text variant="section" tone="brand">
          Mã lịch hẹn: {response.bookingCode}
        </Text>
        <Text variant="secondary">Địa điểm: {labName ?? `Film Lab #${response.filmLabId}`}</Text>
        <Text variant="caption" tone="secondary">
          Khung giờ: {formatConsignmentSlotRange(response.slotStartAt, response.slotEndAt)} ·{' '}
          {formatDateTimeVn(response.slotStartAt)}
        </Text>
        {response.item ? (
          <Text variant="caption" tone="secondary">
            Thiết bị: {response.item.itemName}
            {response.item.desiredPriceVnd !== null
              ? ` · Giá mong muốn ${formatVnd(response.item.desiredPriceVnd)}`
              : ''}
          </Text>
        ) : null}
        <HStack gap="xs" className="flex-wrap">
          <Button
            testID="marketplace.form.to-mine"
            label="Xem trong Của tôi"
            variant="primary"
            size="sm"
            className="flex-1"
            onPress={onToMine}
          />
          <Button
            testID="marketplace.form.new-booking"
            label="Đặt lịch mới"
            variant="outline"
            size="sm"
            className="flex-1"
            onPress={onReset}
          />
        </HStack>
      </VStack>
    </Card>
  );
}

export function LabSelectionBlock({
  labs,
  isPending,
  isError,
  error,
  selectedLabId,
  onSelectLab,
  onRetry,
}: {
  readonly labs: readonly PublicFilmLabSummaryResponse[];
  readonly isPending: boolean;
  readonly isError: boolean;
  readonly error: unknown;
  readonly selectedLabId: number | null;
  readonly onSelectLab: (labId: number) => void;
  readonly onRetry: () => void;
}) {
  if (isPending && labs.length === 0) {
    return (
      <Text testID="marketplace.form.labs-loading" variant="caption" tone="muted">
        Đang tải danh sách Film Lab...
      </Text>
    );
  }
  if (isError && labs.length === 0) {
    return (
      <VStack gap="xs">
        <Alert
          testID="marketplace.form.labs-error"
          tone="danger"
          message={mapConsignmentApiError(error, 'Không thể tải danh sách Film Lab.')}
        />
        <Button
          testID="marketplace.form.labs-retry"
          label="Tải lại danh sách Lab"
          size="sm"
          variant="outline"
          onPress={onRetry}
        />
      </VStack>
    );
  }
  return (
    <FilterChipGroup
      testIDPrefix="marketplace.form.lab"
      label="Chọn Film Lab kiểm định"
      options={labs.map((lab) => ({ value: String(lab.id), label: lab.labName }))}
      value={selectedLabId !== null ? String(selectedLabId) : ''}
      onChange={(rawId) => {
        const parsed = Number(rawId);
        if (Number.isInteger(parsed) && parsed > 0) {
          onSelectLab(parsed);
        }
      }}
      scrollable
    />
  );
}

export function SlotSelectionBlock({
  filmLabId,
  slots,
  isPending,
  isError,
  error,
  selectedSlotStartAt,
  onSelectSlot,
}: {
  readonly filmLabId: number | null;
  readonly slots: readonly ConsignmentSlotResponse[];
  readonly isPending: boolean;
  readonly isError: boolean;
  readonly error: unknown;
  readonly selectedSlotStartAt: string | null;
  readonly onSelectSlot: (slotStartAt: string) => void;
}) {
  if (filmLabId === null) {
    return null;
  }
  if (isPending) {
    return (
      <Text testID="marketplace.form.slots-loading" variant="caption" tone="muted">
        Đang kiểm tra khung giờ trống tại Lab...
      </Text>
    );
  }
  if (isError) {
    return (
      <Alert
        testID="marketplace.form.slots-error"
        tone="danger"
        message={mapConsignmentApiError(error, 'Không thể tải khung giờ nhận ký gửi.')}
      />
    );
  }
  const availableSlots = slots.filter((slot) => slot.available);
  if (availableSlots.length === 0) {
    return (
      <Alert
        testID="marketplace.form.slots-empty"
        tone="info"
        message="Lab chưa mở lịch nhận ký gửi, đã hết chỗ hoặc đóng cửa trong ngày này."
      />
    );
  }
  return (
    <FilterChipGroup
      testIDPrefix="marketplace.form.slot"
      label="Chọn khung giờ trống"
      options={availableSlots.map((slot) => ({
        value: slot.slotStartAt,
        label: `${formatConsignmentSlotRange(slot.slotStartAt, slot.slotEndAt)} (${slot.capacity - slot.bookedCount} chỗ)`,
      }))}
      value={selectedSlotStartAt ?? ''}
      onChange={onSelectSlot}
      scrollable
    />
  );
}
