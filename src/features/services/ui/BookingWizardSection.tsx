import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import {
  CATALOG_STALE_TIME_MS,
  filmLinkApi,
  filmLinkQueryKeys,
  type PublicFilmLabResponse,
  type PublicServicePackage,
  type ServiceOrderQuoteResponse,
  SubmitServiceOrderRequestSchema,
} from '@/shared/api';
import {
  authStore,
  HANDOVER_METHOD_LABELS,
  HandoverMethod,
  PAYMENT_METHOD_LABELS,
  PaymentMethod,
  SERVICE_TIER_LABELS,
  ServiceTier,
  validateServiceOrderRequestInput,
} from '@/shared/domain';
import { useDraftPersistence } from '@/shared/hooks';
import { formatDateTimeVn, formatVnd, useStore } from '@/shared/lib';
import {
  Alert,
  Badge,
  Button,
  Card,
  Checkbox,
  DraftRecoveryBanner,
  FilterChipGroup,
  HStack,
  Icon,
  Input,
  Text,
  VStack,
} from '@/shared/ui';
import {
  addBookingPrintLine,
  addBookingRoll,
  buildLiveOrderPayload,
  buildPickupWindowRange,
  buildSubmitOrderPayload,
  createBookingRollDraft,
  duplicateBookingRoll,
  formatExpressTierCaption,
  isExpressFullError,
  type LiveBookingDraft,
  LiveBookingDraftSchema,
  type LiveBookingInput,
  type LiveBookingPrintLineDraft,
  type LiveBookingRollDraft,
  mapServiceApiError,
  type QuoteRollWarningSummary,
  reconcilePrintLinesForLab,
  removeBookingPrintLine,
  removeBookingRoll,
  resolveRollPackage,
  resolveScanOptionId,
  sanitizePrintLinesForRollCount,
  summarizeQuoteRollWarnings,
  updateBookingPrintLine,
  updateBookingRoll,
} from '../model/services';
import { AddressAutocompleteField } from './AddressAutocompleteField';
import { BookingPrintLinesSection } from './BookingPrintLinesSection';
import { BookingRollEditorCard } from './BookingRollCardSection';
import { ScanPrintProfileModalSection } from './ScanPrintProfileModalSection';

export type BookingWizardSectionProps = {
  readonly selectedLab: PublicFilmLabResponse | null;
  readonly selectedPackage: PublicServicePackage | null;
  readonly onChooseLab: () => void;
  readonly onOrderCreated: () => void;
};

const INITIAL_LIVE_BOOKING_DRAFT: LiveBookingDraft = {
  serviceTier: ServiceTier.STANDARD,
  paymentMethod: PaymentMethod.PAY_AT_LAB,
  rolls: [createBookingRollDraft(null)],
  printLines: [],
  confirmedProfile: null,
  handoverMethod: HandoverMethod.SELF_DROP_OFF,
  specialRequest: '',
  customerAddressLine: '',
  customerDistrict: '',
  customerProvince: '',
  customerPhone: '',
  pickupWindowStartAt: '',
  pickupWindowEndAt: '',
};

const LIVE_SERVICE_TIER_OPTIONS = [
  { value: ServiceTier.STANDARD, label: SERVICE_TIER_LABELS[ServiceTier.STANDARD] },
  { value: ServiceTier.EXPRESS, label: SERVICE_TIER_LABELS[ServiceTier.EXPRESS] },
] as const;

const LIVE_HANDOVER_OPTIONS = [
  {
    value: HandoverMethod.SELF_DROP_OFF,
    label: HANDOVER_METHOD_LABELS[HandoverMethod.SELF_DROP_OFF],
  },
  {
    value: HandoverMethod.PICKUP,
    label: HANDOVER_METHOD_LABELS[HandoverMethod.PICKUP],
  },
] as const;

const LIVE_PAYMENT_OPTIONS = [
  {
    value: PaymentMethod.PAY_AT_LAB,
    label: PAYMENT_METHOD_LABELS[PaymentMethod.PAY_AT_LAB],
  },
  {
    value: PaymentMethod.ONLINE,
    label: PAYMENT_METHOD_LABELS[PaymentMethod.ONLINE],
  },
] as const;

function isBookingDraftEmpty(draft: LiveBookingDraft): boolean {
  const firstRoll = draft.rolls[0];
  if (!firstRoll) {
    return false;
  }
  return (
    draft.rolls.length === 1 &&
    draft.printLines.length === 0 &&
    draft.confirmedProfile === null &&
    firstRoll.filmStockId === null &&
    !firstRoll.filmStockNameText.trim() &&
    !draft.specialRequest.trim() &&
    draft.serviceTier === ServiceTier.STANDARD &&
    draft.paymentMethod === PaymentMethod.PAY_AT_LAB
  );
}

function buildBookingInputFromDraft(
  selectedLab: PublicFilmLabResponse,
  selectedPackage: PublicServicePackage,
  draft: LiveBookingDraft,
): LiveBookingInput {
  const rolls = draft.rolls.map((roll) => {
    const pkg =
      resolveRollPackage(selectedLab, roll.servicePackageId, selectedPackage) ?? selectedPackage;
    return {
      servicePackageId: pkg.id,
      filmFormatId: pkg.filmFormat.id,
      servicePackageScanOptionId: resolveScanOptionId(pkg, roll.scanOptionId),
      filmStockId: roll.filmStockId,
      filmStockNameText: roll.filmStockId ? null : roll.filmStockNameText,
      exposureCount: roll.exposureCount,
      shootingIso: roll.shootingIso,
      pushPullStops: pkg.pushPullAvailable ? roll.pushPullStops : 0,
      crossProcessConfirmed: roll.crossProcessConfirmed,
    };
  });

  const validPrintLines = reconcilePrintLinesForLab(draft.printLines, selectedLab.printPrices);
  const printLines = validPrintLines.map((line) => ({
    printSizeId: line.printSizeId,
    quantity: line.quantity,
    rollSequence: line.rollSequence,
  }));

  return {
    filmLabId: selectedLab.id,
    serviceTier: selectedLab.expressAvailable ? draft.serviceTier : ServiceTier.STANDARD,
    paymentMethod: draft.paymentMethod,
    rolls,
    ...(printLines.length > 0 ? { printLines } : {}),
    ...(draft.confirmedProfile ? { profile: draft.confirmedProfile } : {}),
    filmHandoverMethod: draft.handoverMethod,
    specialRequest: draft.specialRequest,
    customerAddressLine: draft.customerAddressLine,
    customerDistrict: draft.customerDistrict,
    customerProvince: draft.customerProvince,
    customerPhone: draft.customerPhone,
    pickupWindowStartAt: draft.pickupWindowStartAt,
    pickupWindowEndAt: draft.pickupWindowEndAt,
  };
}

function validateLiveBookingInput(input: LiveBookingInput): string | null {
  const payload = buildLiveOrderPayload(input);
  return validateServiceOrderRequestInput({
    filmLabId: payload.filmLabId,
    serviceTier: payload.serviceTier,
    filmHandoverMethod: payload.filmHandoverMethod,
    paymentMethod: payload.paymentMethod,
    specialRequest: payload.specialRequest,
    customerAddressLine: payload.customerAddressLine,
    customerDistrict: payload.customerDistrict,
    customerProvince: payload.customerProvince,
    customerPhone: payload.customerPhone,
    pickupWindowStartAt: payload.pickupWindowStartAt,
    pickupWindowEndAt: payload.pickupWindowEndAt,
    rolls: payload.rolls.map((roll) => ({
      filmStockId: roll.filmStockId,
      filmStockNameText: roll.filmStockNameText,
      filmFormatId: roll.filmFormatId,
      exposureCount: roll.exposureCount,
      shootingIso: roll.shootingIso ?? 400,
      servicePackageId: roll.servicePackageId,
      pushPullStops: roll.pushPullStops ?? 0,
    })),
  });
}

function PickupFieldsSection({
  draft,
  onUpdateDraft,
}: {
  readonly draft: LiveBookingDraft;
  readonly onUpdateDraft: (updater: (prev: LiveBookingDraft) => LiveBookingDraft) => void;
}) {
  return (
    <Card tone="muted">
      <VStack gap="sm">
        <Text variant="secondary">Thông tin lấy phim tận nơi</Text>
        <AddressAutocompleteField
          testIDPrefix="services.geocoding.pickup"
          label="Tìm nhanh địa chỉ (tự điền quận/tỉnh)"
          onSelectAddress={(applied) =>
            onUpdateDraft((prev) => ({
              ...prev,
              customerAddressLine: applied.customerAddressLine,
              customerDistrict: applied.customerDistrict || prev.customerDistrict,
              customerProvince: applied.customerProvince || prev.customerProvince,
            }))
          }
        />
        <Input
          testID="services.booking.pickup-address"
          label="Địa chỉ nhận phim"
          required
          value={draft.customerAddressLine}
          onChangeText={(customerAddressLine) =>
            onUpdateDraft((prev) => ({ ...prev, customerAddressLine }))
          }
          placeholder="42 Nguyễn Huệ"
        />
        <Input
          testID="services.booking.pickup-district"
          label="Quận / Huyện"
          required
          value={draft.customerDistrict}
          onChangeText={(customerDistrict) =>
            onUpdateDraft((prev) => ({ ...prev, customerDistrict }))
          }
          placeholder="Quận 1"
        />
        <Input
          testID="services.booking.pickup-province"
          label="Tỉnh / Thành phố"
          required
          value={draft.customerProvince}
          onChangeText={(customerProvince) =>
            onUpdateDraft((prev) => ({ ...prev, customerProvince }))
          }
          placeholder="TP.HCM"
        />
        <Input
          testID="services.booking.pickup-phone"
          label="Số điện thoại liên hệ"
          required
          value={draft.customerPhone}
          onChangeText={(customerPhone) => onUpdateDraft((prev) => ({ ...prev, customerPhone }))}
          keyboardType="phone-pad"
          placeholder="0908123456"
        />
        <FilterChipGroup
          testIDPrefix="services.booking.pickup-preset"
          label="Chọn nhanh khung giờ lấy phim"
          options={[
            { value: 'MORNING', label: 'Sáng mai (09:00–12:00)' },
            { value: 'AFTERNOON', label: 'Chiều mai (14:00–17:00)' },
          ]}
          value=""
          onChange={(preset) => {
            const range = buildPickupWindowRange(preset === 'AFTERNOON' ? 'AFTERNOON' : 'MORNING');
            onUpdateDraft((prev) => ({
              ...prev,
              pickupWindowStartAt: range.startAt,
              pickupWindowEndAt: range.endAt,
            }));
          }}
        />
        <Input
          testID="services.booking.pickup-start"
          label="Thời gian bắt đầu (ISO)"
          value={draft.pickupWindowStartAt}
          onChangeText={(pickupWindowStartAt) =>
            onUpdateDraft((prev) => ({ ...prev, pickupWindowStartAt }))
          }
          autoCapitalize="none"
          placeholder="2026-11-23T09:00:00+07:00"
        />
        <Input
          testID="services.booking.pickup-end"
          label="Thời gian kết thúc (ISO)"
          value={draft.pickupWindowEndAt}
          onChangeText={(pickupWindowEndAt) =>
            onUpdateDraft((prev) => ({ ...prev, pickupWindowEndAt }))
          }
          autoCapitalize="none"
          placeholder="2026-11-23T12:00:00+07:00"
        />
      </VStack>
    </Card>
  );
}

function QuoteRollWarningsSection({
  warningSummary,
  rolls,
  onToggleCrossProcess,
}: {
  readonly warningSummary: QuoteRollWarningSummary;
  readonly rolls: readonly LiveBookingRollDraft[];
  readonly onToggleCrossProcess: (index: number, checked: boolean) => void;
}) {
  const rollSeqs = Object.keys(warningSummary.warningsByRollSequence)
    .map(Number)
    .sort((a, b) => a - b);
  if (rollSeqs.length === 0) {
    return null;
  }

  return (
    <VStack gap="xs" testID="services.booking.warnings">
      {rollSeqs.map((seq) => {
        const warnings = warningSummary.warningsByRollSequence[seq] ?? [];
        const rollIdx = seq - 1;
        const rollDraft = rolls[rollIdx];
        const hasCrossProcess = warnings.some((w) => w.code === 'CROSS_PROCESS');
        return (
          <VStack key={seq} gap="xs">
            {warnings.map((warning) => (
              <Alert
                key={`${seq}-${warning.code}`}
                testID={`services.booking.roll.${rollIdx}.warning.${warning.code}`}
                tone={warning.code === 'INCOMPATIBLE_PROCESS' ? 'danger' : 'warning'}
                message={`Cuộn #${seq}: ${warning.message}`}
              />
            ))}
            {hasCrossProcess && rollDraft ? (
              <Checkbox
                testID={`services.booking.roll.${rollIdx}.cross-process-confirm`}
                checked={rollDraft.crossProcessConfirmed}
                accessibilityLabel={`Tôi xác nhận tráng chéo quy trình cho Cuộn #${seq}`}
                onToggle={() => onToggleCrossProcess(rollIdx, !rollDraft.crossProcessConfirmed)}
              >
                <Text variant="caption" tone="secondary">
                  {`Tôi xác nhận tráng chéo quy trình cho Cuộn #${seq}`}
                </Text>
              </Checkbox>
            ) : null}
          </VStack>
        );
      })}
    </VStack>
  );
}

function QuoteSummaryCard({
  quote,
  warningSummary,
  rolls,
  onToggleCrossProcess,
}: {
  readonly quote: ServiceOrderQuoteResponse;
  readonly warningSummary: QuoteRollWarningSummary;
  readonly rolls: readonly LiveBookingRollDraft[];
  readonly onToggleCrossProcess: (index: number, checked: boolean) => void;
}) {
  return (
    <Card testID="services.booking.quote-summary" tone="muted">
      <VStack gap="xs">
        <HStack justify="between" align="center" gap="xs" className="flex-wrap">
          <Text variant="caption" tone="secondary" className="min-w-0 shrink">
            Tạm tính ({quote.rolls.length} cuộn)
          </Text>
          <Text variant="caption">{formatVnd(quote.subtotalVnd)}</Text>
        </HStack>
        {quote.expressSurchargeVnd > 0 ? (
          <HStack justify="between" align="center" gap="xs" className="flex-wrap">
            <Text variant="caption" tone="brand" className="min-w-0 shrink">
              Phụ phí Ưu tiên (Express)
            </Text>
            <Text variant="caption" tone="brand">
              {formatVnd(quote.expressSurchargeVnd)}
            </Text>
          </HStack>
        ) : null}
        {quote.printLines.map((line) => (
          <HStack
            key={`${line.printSizeId}-${line.rollSequence ?? 'all'}-${line.quantity}-${line.amountVnd}`}
            justify="between"
            align="center"
            gap="xs"
            className="flex-wrap"
          >
            <Text variant="caption" tone="secondary" className="min-w-0 shrink">
              In {line.code} × {line.quantity}
              {line.rollSequence ? ` (Cuộn #${line.rollSequence})` : ''}
            </Text>
            <Text variant="caption">{formatVnd(line.amountVnd)}</Text>
          </HStack>
        ))}
        {quote.printSubtotalVnd > 0 ? (
          <HStack justify="between" align="center" gap="xs" className="flex-wrap">
            <Text variant="caption" tone="secondary" className="min-w-0 shrink">
              Tổng tiền in ảnh
            </Text>
            <Text variant="caption">{formatVnd(quote.printSubtotalVnd)}</Text>
          </HStack>
        ) : null}
        <HStack justify="between" align="center" gap="xs" className="flex-wrap">
          <Text variant="caption" tone="secondary" className="min-w-0 shrink">
            Phí giao nhận
          </Text>
          <Text variant="caption">{formatVnd(quote.deliveryFeeVnd)}</Text>
        </HStack>
        <HStack
          justify="between"
          align="center"
          gap="xs"
          className="flex-wrap pt-1 border-t border-border"
        >
          <Text variant="heading" className="min-w-0 shrink">
            Tổng ước tính
          </Text>
          <Text variant="title" tone="brand">
            {formatVnd(quote.estimatedTotalVnd)}
          </Text>
        </HStack>
        <Text variant="caption" tone="muted">
          Dự kiến trả: {formatDateTimeVn(quote.expectedReturnAt)}
        </Text>
        <QuoteRollWarningsSection
          warningSummary={warningSummary}
          rolls={rolls}
          onToggleCrossProcess={onToggleCrossProcess}
        />
      </VStack>
    </Card>
  );
}

export function BookingWizardSection({
  selectedLab,
  selectedPackage,
  onChooseLab,
  onOrderCreated,
}: BookingWizardSectionProps) {
  const queryClient = useQueryClient();
  const accountId = useStore(authStore, (state) => state.user?.id ?? null);
  const [stockSearch, setStockSearch] = useState('');
  const [activeRollIndex, setActiveRollIndex] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [expressFull, setExpressFull] = useState(false);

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

  const stocksQuery = useQuery({
    queryKey: filmLinkQueryKeys.catalogs.stocks(stockSearch),
    queryFn: () => filmLinkApi.searchFilmStocks(stockSearch),
    staleTime: CATALOG_STALE_TIME_MS,
  });

  const quoteMutation = useMutation({
    mutationFn: (payload: Parameters<typeof filmLinkApi.quoteServiceOrder>[0]) =>
      filmLinkApi.quoteServiceOrder(payload),
  });

  const submitMutation = useMutation({
    mutationFn: (payload: Parameters<typeof filmLinkApi.createServiceOrderRequest>[0]) =>
      filmLinkApi.createServiceOrderRequest(payload),
  });

  if (!selectedLab || !selectedPackage) {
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
        <Card tone="muted">
          <VStack gap="sm">
            <Text variant="heading">Chưa chọn Phòng Lab & gói dịch vụ</Text>
            <Text variant="secondary" tone="secondary">
              Vui lòng chọn một Phòng Lab đối tác và gói tráng scan từ danh bạ trước khi tạo đơn.
            </Text>
            <Button
              testID="services.booking.choose-lab"
              label="Chọn Phòng Lab"
              variant="primary"
              onPress={onChooseLab}
            />
          </VStack>
        </Card>
      </VStack>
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
      await queryClient.invalidateQueries({ queryKey: filmLinkQueryKeys.orders.all });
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

      <Card>
        <VStack gap="md">
          {selectedLab.expressAvailable ? (
            <VStack gap="xs">
              <FilterChipGroup
                testIDPrefix="services.booking.tier"
                label="Tốc độ xử lý đơn hàng"
                options={LIVE_SERVICE_TIER_OPTIONS}
                value={draft.serviceTier}
                onChange={(serviceTier) => {
                  setError(null);
                  setExpressFull(false);
                  updateDraft((prev) => ({ ...prev, serviceTier }));
                }}
              />
              <Text variant="caption" tone="brand">
                {formatExpressTierCaption(selectedLab)}
              </Text>
            </VStack>
          ) : (
            <VStack gap="none">
              <Text variant="secondary">Tốc độ xử lý: Tiêu chuẩn (Standard)</Text>
              <Text testID="services.booking.tier-unavailable" variant="caption" tone="muted">
                {formatExpressTierCaption(selectedLab)}
              </Text>
            </VStack>
          )}

          <FilterChipGroup
            testIDPrefix="services.booking.payment"
            label="Phương thức thanh toán"
            options={LIVE_PAYMENT_OPTIONS}
            value={draft.paymentMethod}
            onChange={(paymentMethod) => {
              setError(null);
              updateDraft((prev) => ({ ...prev, paymentMethod }));
            }}
          />

          <FilterChipGroup
            testIDPrefix="services.booking.handover"
            label="Phương thức bàn giao phim"
            options={LIVE_HANDOVER_OPTIONS}
            value={draft.handoverMethod}
            onChange={(handoverMethod) => {
              setError(null);
              const range =
                handoverMethod === HandoverMethod.PICKUP && !draft.pickupWindowStartAt
                  ? buildPickupWindowRange('MORNING')
                  : null;
              updateDraft((prev) => ({
                ...prev,
                handoverMethod,
                ...(range
                  ? { pickupWindowStartAt: range.startAt, pickupWindowEndAt: range.endAt }
                  : {}),
              }));
            }}
          />

          <Text variant="caption" tone="muted">
            Hỗ trợ Tự mang đến Lab hoặc Shipper lấy nội thành với Thanh toán tại Lab hoặc VNPay. Gửi
            bưu kiện (PARCEL_SHIPPING) và COD hiện chưa khả dụng.
          </Text>

          {draft.handoverMethod === HandoverMethod.PICKUP ? (
            <PickupFieldsSection draft={draft} onUpdateDraft={updateDraft} />
          ) : null}

          <Input
            testID="services.booking.note"
            label="Ghi chú kỹ thuật viên"
            value={draft.specialRequest}
            onChangeText={(specialRequest) => updateDraft((prev) => ({ ...prev, specialRequest }))}
            placeholder="Ví dụ: giữ nguyên vỏ cuộn, ưu tiên tone da tự nhiên..."
            icon={<Icon name="document-text-outline" size="sm" tone="muted" />}
          />

          {quoteMutation.data ? (
            <QuoteSummaryCard
              quote={quoteMutation.data}
              warningSummary={warningSummary}
              rolls={draft.rolls}
              onToggleCrossProcess={(idx, checked) =>
                handleUpdateRoll(idx, (roll) => ({ ...roll, crossProcessConfirmed: checked }))
              }
            />
          ) : null}

          <Button
            testID="services.booking.quote"
            label={quoteMutation.isPending ? 'Đang tính báo giá...' : 'Tính báo giá trực tuyến'}
            variant="outline"
            size="md"
            loading={quoteMutation.isPending}
            onPress={() => void handleQuote()}
          />

          <Button
            testID="services.booking.submit"
            label={submitMutation.isPending ? 'Đang gửi đơn...' : 'Xác nhận đặt tráng & scan'}
            variant="primary"
            size="lg"
            disabled={
              warningSummary.hasIncompatibleProcess ||
              warningSummary.unconfirmedCrossProcessSequences.length > 0
            }
            loading={submitMutation.isPending}
            onPress={() => void handleSubmit()}
          />
        </VStack>
      </Card>
    </VStack>
  );
}
