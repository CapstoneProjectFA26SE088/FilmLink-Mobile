import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useMemo, useState } from 'react';
import {
  type ConsignmentBookingResponse,
  type ConsignmentSlotResponse,
  createConsignmentBooking,
  fetchLabConsignmentSlots,
  fetchMyPayoutAccount,
  filmLinkQueryKeys,
  type PublicFilmLabSummaryResponse,
  searchPublicFilmLabs,
} from '@/shared/api';
import {
  authStore,
  type ConsignmentDraft,
  ConsignmentDraftSchema,
  ConsignmentItemType,
  ErrorCode,
  validateConsignmentBookingInput,
} from '@/shared/domain';
import { useDraftPersistence } from '@/shared/hooks';
import { formatDateTimeVn, formatVnd, hasErrorCode, useStore } from '@/shared/lib';
import {
  Alert,
  Badge,
  Button,
  Card,
  DraftRecoveryBanner,
  FilterChipGroup,
  HStack,
  Input,
  Text,
  VStack,
} from '@/shared/ui';
import {
  buildUpcomingBookingDates,
  CONSIGNMENT_ITEM_TYPE_OPTIONS,
  formatConsignmentSlotRange,
  getBookingStatusLabel,
  mapConsignmentApiError,
} from '../model/marketplace';

type SavedBookingAction = (booking: {
  readonly bookingId: number;
  readonly bookingCode: string;
  readonly filmLabId: number;
  readonly labName: string | null;
  readonly slotStartAt: string;
  readonly slotEndAt: string;
  readonly itemType: ConsignmentItemType;
  readonly itemName: string;
  readonly desiredPriceVnd: number | null;
  readonly status: ConsignmentBookingResponse['status'];
  readonly createdAt: string;
}) => Promise<void>;

function createInitialConsignmentDraft(todayVn: string): ConsignmentDraft {
  return {
    filmLabId: null,
    bookingDate: todayVn,
    slotStartAt: null,
    itemType: ConsignmentItemType.CAMERA_BODY,
    itemName: '',
    sellerDescription: '',
    desiredPriceText: '',
  };
}

function isConsignmentDraftEmpty(draft: ConsignmentDraft): boolean {
  return (
    draft.filmLabId === null &&
    draft.slotStartAt === null &&
    draft.itemName.trim().length === 0 &&
    draft.sellerDescription.trim().length === 0 &&
    draft.desiredPriceText.trim().length === 0
  );
}

function BookingConfirmationCard({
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

function LabSelectionBlock({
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

function SlotSelectionBlock({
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

export function ConsignmentFormSection({
  onSuccess,
  onOpenMineTab,
  onBookingSaved,
}: {
  readonly onSuccess: () => void;
  readonly onOpenMineTab: () => void;
  readonly onBookingSaved: SavedBookingAction;
}) {
  const user = useStore(authStore, (state) => state.user);
  const queryClient = useQueryClient();
  const upcomingDates = useMemo(() => buildUpcomingBookingDates(new Date(), 14), []);
  const todayVn = upcomingDates[0]?.value ?? '';
  const initialDraft = useMemo(() => createInitialConsignmentDraft(todayVn), [todayVn]);

  const {
    draft,
    hasRecoverableDraft,
    pendingRetry,
    lastErrorDetail,
    lastSavedAt,
    updateDraft,
    restoreDraft,
    markSubmissionFailed,
    clearDraft,
  } = useDraftPersistence<ConsignmentDraft>({
    flowKey: 'marketplace_draft',
    accountId: user?.id ?? null,
    schema: ConsignmentDraftSchema,
    initialDraft,
    isEmpty: isConsignmentDraftEmpty,
  });

  const activeBookingDate =
    draft.bookingDate && draft.bookingDate >= todayVn ? draft.bookingDate : todayVn;

  const [formError, setFormError] = useState<string | null>(null);
  const [confirmedBooking, setConfirmedBooking] = useState<{
    readonly response: ConsignmentBookingResponse;
    readonly labName: string | null;
  } | null>(null);

  const payoutAccountQuery = useQuery({
    queryKey: filmLinkQueryKeys.payoutAccount.me(),
    queryFn: fetchMyPayoutAccount,
    enabled: Boolean(user),
    retry: false,
  });

  const isPayoutUnset =
    payoutAccountQuery.isError &&
    hasErrorCode(payoutAccountQuery.error, ErrorCode.PAYOUT_ACCOUNT_NOT_FOUND);

  const labsQuery = useQuery({
    queryKey: filmLinkQueryKeys.labs.list({ size: 100 }),
    queryFn: () => searchPublicFilmLabs({ size: 100 }),
  });

  const labs = labsQuery.data?.content ?? [];
  const selectedLab = labs.find((lab) => lab.id === draft.filmLabId) ?? null;

  const slotsQuery = useQuery({
    queryKey: filmLinkQueryKeys.marketplace.slots(draft.filmLabId ?? 0, activeBookingDate),
    queryFn: () => fetchLabConsignmentSlots(draft.filmLabId ?? 0, activeBookingDate),
    enabled: draft.filmLabId !== null && activeBookingDate.length > 0,
  });

  const bookingMutation = useMutation({
    mutationFn: (payload: {
      readonly filmLabId: number;
      readonly slotStartAt: string;
      readonly itemType: ConsignmentItemType;
      readonly itemName: string;
      readonly sellerDescription: string;
      readonly desiredPriceVnd: number | null;
    }) =>
      createConsignmentBooking({
        filmLabId: payload.filmLabId,
        slotStartAt: payload.slotStartAt,
        item: {
          itemType: payload.itemType,
          itemName: payload.itemName,
          sellerDescription: payload.sellerDescription,
          desiredPriceVnd: payload.desiredPriceVnd,
        },
      }),
    onSuccess: async (booking) => {
      setFormError(null);
      const labName = selectedLab?.labName ?? `Film Lab #${booking.filmLabId}`;
      await onBookingSaved({
        bookingId: booking.id,
        bookingCode: booking.bookingCode,
        filmLabId: booking.filmLabId,
        labName,
        slotStartAt: booking.slotStartAt,
        slotEndAt: booking.slotEndAt,
        itemType: booking.item?.itemType ?? draft.itemType,
        itemName: booking.item?.itemName ?? draft.itemName.trim(),
        desiredPriceVnd: booking.item?.desiredPriceVnd ?? null,
        status: booking.status,
        createdAt: booking.createdAt,
      });
      await clearDraft();
      setConfirmedBooking({ response: booking, labName });
    },
    onError: async (error) => {
      await markSubmissionFailed(error);
      setFormError(mapConsignmentApiError(error, 'Không thể đặt lịch hẹn ký gửi.'));
      if (hasErrorCode(error, ErrorCode.CONSIGNMENT_SLOT_FULL) && draft.filmLabId !== null) {
        void queryClient.invalidateQueries({
          queryKey: filmLinkQueryKeys.marketplace.slots(draft.filmLabId, activeBookingDate),
        });
      }
    },
  });

  const handleSubmit = () => {
    const check = validateConsignmentBookingInput({
      filmLabId: draft.filmLabId,
      slotStartAt: draft.slotStartAt,
      itemName: draft.itemName,
      sellerDescription: draft.sellerDescription,
      desiredPriceText: draft.desiredPriceText,
    });
    if (!check.valid || draft.filmLabId === null || !draft.slotStartAt) {
      setFormError(check.error ?? 'Thông tin đặt lịch ký gửi chưa hợp lệ.');
      return;
    }
    setFormError(null);
    bookingMutation.mutate({
      filmLabId: draft.filmLabId,
      slotStartAt: draft.slotStartAt,
      itemType: draft.itemType,
      itemName: draft.itemName.trim(),
      sellerDescription: draft.sellerDescription.trim(),
      desiredPriceVnd: check.parsedDesiredPriceVnd,
    });
  };

  if (confirmedBooking) {
    return (
      <BookingConfirmationCard
        response={confirmedBooking.response}
        labName={confirmedBooking.labName}
        onToMine={() => {
          setConfirmedBooking(null);
          onOpenMineTab();
        }}
        onReset={() => {
          setConfirmedBooking(null);
          onSuccess();
        }}
      />
    );
  }

  return (
    <Card>
      <VStack gap="md">
        <Text variant="heading">Đặt lịch ký gửi thiết bị tại Lab</Text>
        <Text variant="caption" tone="muted">
          Mang thiết bị tới Film Lab kiểm định kỹ thuật và nhận đề xuất giá bán công khai.
        </Text>

        {isPayoutUnset ? (
          <VStack gap="xs">
            <Alert
              testID="marketplace.form.payout-warning"
              tone="warning"
              message="Bạn chưa thiết lập tài khoản ngân hàng nhận tiền khi thiết bị bán thành công."
            />
            <Button
              testID="marketplace.form.open-payout"
              label="Thiết lập tài khoản nhận tiền"
              size="sm"
              variant="outline"
              onPress={onOpenMineTab}
            />
          </VStack>
        ) : null}

        <DraftRecoveryBanner
          testID="marketplace.form.draft-recovery"
          visible={hasRecoverableDraft}
          pendingRetry={pendingRetry}
          lastErrorDetail={lastErrorDetail}
          lastSavedAt={lastSavedAt}
          onRestore={() => void restoreDraft()}
          onDiscard={() => void clearDraft()}
        />

        <LabSelectionBlock
          labs={labs}
          isPending={labsQuery.isPending}
          isError={labsQuery.isError}
          error={labsQuery.error}
          selectedLabId={draft.filmLabId}
          onSelectLab={(filmLabId) =>
            updateDraft((prev) => ({ ...prev, filmLabId, slotStartAt: null }))
          }
          onRetry={() => void labsQuery.refetch()}
        />

        <FilterChipGroup
          testIDPrefix="marketplace.form.date"
          label="Ngày mang thiết bị tới Lab (GMT+7)"
          options={upcomingDates}
          value={activeBookingDate}
          onChange={(bookingDate) =>
            updateDraft((prev) => ({ ...prev, bookingDate, slotStartAt: null }))
          }
          scrollable
        />

        <SlotSelectionBlock
          filmLabId={draft.filmLabId}
          slots={slotsQuery.data ?? []}
          isPending={slotsQuery.isPending}
          isError={slotsQuery.isError}
          error={slotsQuery.error}
          selectedSlotStartAt={draft.slotStartAt}
          onSelectSlot={(slotStartAt) => updateDraft((prev) => ({ ...prev, slotStartAt }))}
        />

        <FilterChipGroup
          testIDPrefix="marketplace.form.type"
          label="Loại thiết bị"
          options={CONSIGNMENT_ITEM_TYPE_OPTIONS}
          value={draft.itemType}
          onChange={(itemType) => updateDraft((prev) => ({ ...prev, itemType }))}
        />

        <Input
          testID="marketplace.form.item-name"
          label="Tên thiết bị (2–150 ký tự)"
          placeholder="Ví dụ: Nikon FM2n Black + 50mm f/1.4"
          value={draft.itemName}
          onChangeText={(itemName) => updateDraft((prev) => ({ ...prev, itemName }))}
        />

        <Input
          testID="marketplace.form.desired-price"
          label="Giá mong muốn (VNĐ, tùy chọn)"
          placeholder="Ví dụ: 3500000"
          value={draft.desiredPriceText}
          onChangeText={(desiredPriceText) =>
            updateDraft((prev) => ({ ...prev, desiredPriceText }))
          }
          keyboardType="numeric"
        />

        <Input
          testID="marketplace.form.description"
          label="Mô tả tình trạng & phụ kiện (20–2000 ký tự)"
          placeholder="Nêu rõ ngoại hình, hoạt động cơ tốc, đo sáng và phụ kiện kèm theo..."
          value={draft.sellerDescription}
          onChangeText={(sellerDescription) =>
            updateDraft((prev) => ({ ...prev, sellerDescription }))
          }
          multiline
        />

        {formError ? (
          <Alert testID="marketplace.form.error" tone="danger" message={formError} />
        ) : null}

        <Button
          testID="marketplace.form.submit"
          label={bookingMutation.isPending ? 'Đang gửi lịch hẹn...' : 'Đặt lịch kiểm định ký gửi'}
          variant="primary"
          disabled={bookingMutation.isPending}
          onPress={handleSubmit}
        />
      </VStack>
    </Card>
  );
}
