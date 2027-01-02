import { useState } from 'react';
import {
  type PublicFilmLabResponse,
  type PublicServicePackage,
  SubmitServiceOrderRequestSchema,
} from '@/shared/api';
import { authStore, consumePendingReorderSeed, ServiceTier } from '@/shared/domain';
import { useDraftPersistence, useOnSignal } from '@/shared/hooks';
import { formatVnd, useStore } from '@/shared/lib';
import { Alert, Badge, Button, Card, DraftRecoveryBanner, Text, VStack } from '@/shared/ui';
import {
  addBookingPrintLine,
  addBookingRoll,
  applyReorderSeedToBookingDraft,
  buildLiveOrderPayload,
  buildSubmitOrderPayload,
  duplicateBookingRoll,
  isExpressFullError,
  type LiveBookingDraft,
  LiveBookingDraftSchema,
  type LiveBookingPrintLineDraft,
  type LiveBookingRollDraft,
  mapServiceApiError,
  reconcilePrintLinesForLab,
  removeBookingPrintLine,
  removeBookingRoll,
  sanitizePrintLinesForRollCount,
  summarizeQuoteRollWarnings,
  updateBookingPrintLine,
  updateBookingRoll,
} from '../model/services';
import {
  buildBookingInputFromDraft,
  INITIAL_LIVE_BOOKING_DRAFT,
  isBookingDraftEmpty,
  useBookingWizardQueries,
  validateLiveBookingInput,
} from '../queries/useBookingWizardQueries';
import { BookingPrintLinesSection } from './BookingPrintLinesSection';
import { BookingRollEditorCard } from './BookingRollCardSection';
import { BookingDeliveryOptionsCard, BookingEmptySelectionView } from './BookingWizardOptionsCard';
import { ScanPrintProfileModalSection } from './ScanPrintProfileModalSection';

export type BookingWizardSectionProps = {
  readonly selectedLab: PublicFilmLabResponse | null;
  readonly selectedPackage: PublicServicePackage | null;
  readonly reorderOrderId?: number | null;
  readonly onApplyReorderPackage?: (pkg: PublicServicePackage) => void;
  readonly onChooseLab: () => void;
  readonly onOrderCreated: () => void;
};

export function BookingWizardSection({
  selectedLab,
  selectedPackage,
  reorderOrderId = null,
  onApplyReorderPackage,
  onChooseLab,
  onOrderCreated,
}: BookingWizardSectionProps) {
  const accountId = useStore(authStore, (state) => state.user?.id ?? null);
  const [stockSearch, setStockSearch] = useState('');
  const [activeRollIndex, setActiveRollIndex] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [expressFull, setExpressFull] = useState(false);
  const [reorderNotice, setReorderNotice] = useState<string | null>(null);

  const {
    draft,
    idempotencyKey,
    hasRecoverableDraft,
    pendingRetry,
    lastErrorDetail,
    lastSavedAt,
    updateDraft,
    restoreDraft,
    markSubmissionFailed,
    clearDraft,
  } = useDraftPersistence<LiveBookingDraft>({
    flowKey: 'services_booking_wizard',
    accountId,
    schema: LiveBookingDraftSchema,
    initialDraft: INITIAL_LIVE_BOOKING_DRAFT,
    isEmpty: isBookingDraftEmpty,
  });

  const { stocksQuery, quoteMutation, submitMutation } = useBookingWizardQueries(stockSearch);

  useOnSignal(
    reorderOrderId,
    (orderId) => {
      if (!selectedLab || !selectedPackage) {
        return;
      }
      const seed = consumePendingReorderSeed(orderId);
      if (!seed || seed.labId !== selectedLab.id) {
        return;
      }
      const applied = applyReorderSeedToBookingDraft(
        seed,
        selectedLab,
        selectedPackage,
        INITIAL_LIVE_BOOKING_DRAFT,
      );
      setError(null);
      setExpressFull(false);
      setActiveRollIndex(0);
      setReorderNotice(applied.notice);
      updateDraft(applied.draft);
      onApplyReorderPackage?.(applied.primaryPackage);
    },
    { ready: Boolean(selectedLab && selectedPackage) },
  );

  if (!selectedLab || !selectedPackage) {
    return (
      <BookingEmptySelectionView
        hasRecoverableDraft={hasRecoverableDraft}
        pendingRetry={pendingRetry}
        lastErrorDetail={lastErrorDetail}
        lastSavedAt={lastSavedAt}
        onRestore={restoreDraft}
        onDiscard={() => void clearDraft()}
        onChooseLab={onChooseLab}
      />
    );
  }

  const handleQuote = async () => {
    const input = buildBookingInputFromDraft(selectedLab, selectedPackage, draft);
    const validationError = validateLiveBookingInput(input);
    if (validationError) {
      setError(validationError);
      return;
    }
    setError(null);
    setExpressFull(false);
    try {
      await quoteMutation.mutateAsync(buildLiveOrderPayload(input));
    } catch (err) {
      setExpressFull(isExpressFullError(err));
      setError(mapServiceApiError(err));
    }
  };

  const warningSummary = summarizeQuoteRollWarnings(quoteMutation.data ?? null, draft.rolls);

  const handleSubmit = async () => {
    if (warningSummary.hasIncompatibleProcess) {
      setError(
        'Có cuộn phim không tương thích quy trình tráng. Vui lòng đổi gói dịch vụ trước khi đặt đơn.',
      );
      return;
    }
    if (warningSummary.unconfirmedCrossProcessSequences.length > 0) {
      setError('Vui lòng tích xác nhận tráng chéo quy trình cho các cuộn phim có cảnh báo.');
      return;
    }
    const input = buildBookingInputFromDraft(selectedLab, selectedPackage, draft);
    const validationError = validateLiveBookingInput(input);
    if (validationError) {
      setError(validationError);
      return;
    }
    const parsed = SubmitServiceOrderRequestSchema.safeParse(
      buildSubmitOrderPayload(input, idempotencyKey),
    );
    if (!parsed.success) {
      setError('Thông tin đơn hàng hoặc khung giờ lấy phim chưa đúng định dạng ISO.');
      return;
    }
    setError(null);
    setExpressFull(false);
    try {
      await submitMutation.mutateAsync(parsed.data);
      await clearDraft();
      onOrderCreated();
    } catch (err) {
      setExpressFull(isExpressFullError(err));
      setError(mapServiceApiError(err));
      void markSubmissionFailed(err);
    }
  };

  const handleUpdateRoll = (
    index: number,
    updater: (roll: LiveBookingRollDraft) => LiveBookingRollDraft,
  ) => {
    setError(null);
    updateDraft((prev) => ({ ...prev, rolls: [...updateBookingRoll(prev.rolls, index, updater)] }));
  };

  const effectivePrintLines = reconcilePrintLinesForLab(draft.printLines, selectedLab.printPrices);

  return (
    <VStack gap="md">
      <DraftRecoveryBanner
        testID="services.booking.draft-recovery"
        visible={hasRecoverableDraft}
        pendingRetry={pendingRetry}
        lastErrorDetail={lastErrorDetail}
        lastSavedAt={lastSavedAt}
        onRestore={restoreDraft}
        onDiscard={() => void clearDraft()}
      />

      {reorderNotice ? (
        <Alert testID="services.booking.reorder-notice" tone="warning" message={reorderNotice} />
      ) : null}

      {error ? (
        <VStack gap="xs">
          <Alert testID="services.booking.error" tone="danger" message={error} />
          {expressFull ? (
            <Button
              testID="services.booking.express-fallback"
              label="Chuyển về gói Tiêu chuẩn"
              size="sm"
              variant="secondary"
              onPress={() => {
                setExpressFull(false);
                setError(null);
                updateDraft((prev) => ({ ...prev, serviceTier: ServiceTier.STANDARD }));
              }}
            />
          ) : null}
        </VStack>
      ) : null}

      <Card tone="brand">
        <VStack gap="xs">
          <Badge
            label={`${selectedPackage.filmProcess.displayName} · ${selectedPackage.filmFormat.displayName}`}
            tone="brand"
          />
          <Text variant="heading">{selectedLab.labName}</Text>
          <Text variant="secondary" tone="secondary">
            {selectedPackage.packageName} · {formatVnd(selectedPackage.priceVnd)}/cuộn ·{' '}
            {selectedPackage.turnaroundDays} ngày
          </Text>
        </VStack>
      </Card>

      <BookingRollEditorCard
        rolls={draft.rolls}
        activeIndex={activeRollIndex}
        selectedLab={selectedLab}
        fallbackPackage={selectedPackage}
        stocks={stocksQuery.data ?? []}
        onChangeStockSearch={setStockSearch}
        onAddRoll={() => {
          setError(null);
          const nextIndex = draft.rolls.length;
          updateDraft((prev) => ({
            ...prev,
            rolls: [...addBookingRoll(prev.rolls, selectedPackage.id)],
          }));
          setActiveRollIndex(nextIndex);
        }}
        onSelectRoll={setActiveRollIndex}
        onDuplicateRoll={(idx) => {
          setError(null);
          updateDraft((prev) => ({ ...prev, rolls: [...duplicateBookingRoll(prev.rolls, idx)] }));
          setActiveRollIndex(Math.min(idx + 1, 19));
        }}
        onRemoveRoll={(idx) => {
          setError(null);
          updateDraft((prev) => {
            const nextRolls = [...removeBookingRoll(prev.rolls, idx)];
            return {
              ...prev,
              rolls: nextRolls,
              printLines: [...sanitizePrintLinesForRollCount(prev.printLines, nextRolls.length)],
            };
          });
          setActiveRollIndex((prevIdx) => Math.max(0, Math.min(prevIdx, draft.rolls.length - 2)));
        }}
        onUpdateRoll={handleUpdateRoll}
      />

      <BookingPrintLinesSection
        printPrices={selectedLab.printPrices}
        rollCount={draft.rolls.length}
        lines={effectivePrintLines}
        onAddLine={(printSizeId) => {
          setError(null);
          updateDraft((prev) => ({
            ...prev,
            printLines: [
              ...addBookingPrintLine(
                reconcilePrintLinesForLab(prev.printLines, selectedLab.printPrices),
                printSizeId,
              ),
            ],
          }));
        }}
        onUpdateLine={(
          index: number,
          updater: (prev: LiveBookingPrintLineDraft) => LiveBookingPrintLineDraft,
        ) => {
          setError(null);
          updateDraft((prev) => ({
            ...prev,
            printLines: [
              ...updateBookingPrintLine(
                reconcilePrintLinesForLab(prev.printLines, selectedLab.printPrices),
                index,
                updater,
              ),
            ],
          }));
        }}
        onRemoveLine={(index) => {
          setError(null);
          updateDraft((prev) => ({
            ...prev,
            printLines: [
              ...removeBookingPrintLine(
                reconcilePrintLinesForLab(prev.printLines, selectedLab.printPrices),
                index,
              ),
            ],
          }));
        }}
      />

      <ScanPrintProfileModalSection
        labId={selectedLab.id}
        value={draft.confirmedProfile}
        onChange={(confirmedProfile) => {
          setError(null);
          updateDraft((prev) => ({ ...prev, confirmedProfile }));
        }}
      />

      <BookingDeliveryOptionsCard
        selectedLab={selectedLab}
        draft={draft}
        quote={quoteMutation.data}
        warningSummary={warningSummary}
        isQuoting={quoteMutation.isPending}
        isSubmitting={submitMutation.isPending}
        onClearError={() => setError(null)}
        onResetExpressFull={() => setExpressFull(false)}
        onUpdateDraft={updateDraft}
        onToggleCrossProcess={(idx, checked) =>
          handleUpdateRoll(idx, (roll) => ({ ...roll, crossProcessConfirmed: checked }))
        }
        onQuote={() => void handleQuote()}
        onSubmit={() => void handleSubmit()}
      />
    </VStack>
  );
}
