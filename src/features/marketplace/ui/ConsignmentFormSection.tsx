import { useMemo, useState } from 'react';
import type { ConsignmentBookingResponse } from '@/shared/api';
import {
  authStore,
  type ConsignmentDraft,
  ConsignmentDraftSchema,
  type ConsignmentItemType,
  ErrorCode,
  validateConsignmentBookingInput,
} from '@/shared/domain';
import { useDraftPersistence } from '@/shared/hooks';
import { hasErrorCode, useStore } from '@/shared/lib';
import {
  Alert,
  Button,
  Card,
  DraftRecoveryBanner,
  FilterChipGroup,
  Input,
  Text,
  VStack,
} from '@/shared/ui';
import {
  buildUpcomingBookingDates,
  CONSIGNMENT_ITEM_TYPE_OPTIONS,
  mapConsignmentApiError,
} from '../model/marketplace';
import {
  createInitialConsignmentDraft,
  isConsignmentDraftEmpty,
  useConsignmentFormQueries,
} from '../queries/useConsignmentFormQueries';
import {
  BookingConfirmationCard,
  LabSelectionBlock,
  SlotSelectionBlock,
} from './ConsignmentFormParts';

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

  const { payoutAccountQuery, labsQuery, slotsQuery, bookingMutation } = useConsignmentFormQueries({
    isAuthenticated: Boolean(user),
    filmLabId: draft.filmLabId,
    activeBookingDate,
    onBookingSuccess: async (booking) => {
      setFormError(null);
      const labsList = labsQuery.data?.content ?? [];
      const matchedLab = labsList.find((lab) => lab.id === booking.filmLabId) ?? null;
      const labName = matchedLab?.labName ?? `Film Lab #${booking.filmLabId}`;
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
    onBookingError: async (error) => {
      await markSubmissionFailed(error);
      setFormError(mapConsignmentApiError(error, 'Không thể đặt lịch hẹn ký gửi.'));
    },
  });

  const isPayoutUnset =
    payoutAccountQuery.isError &&
    hasErrorCode(payoutAccountQuery.error, ErrorCode.PAYOUT_ACCOUNT_NOT_FOUND);
  const labs = labsQuery.data?.content ?? [];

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
