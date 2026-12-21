import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  CATALOG_STALE_TIME_MS,
  filmLinkApi,
  filmLinkQueryKeys,
  type PublicFilmLabResponse,
  type PublicServicePackage,
} from '@/shared/api';
import {
  HANDOVER_METHOD_LABELS,
  HandoverMethod,
  PAYMENT_METHOD_LABELS,
  PaymentMethod,
  SERVICE_TIER_LABELS,
  ServiceTier,
  validateServiceOrderRequestInput,
} from '@/shared/domain';
import {
  buildLiveOrderPayload,
  createBookingRollDraft,
  type LiveBookingDraft,
  type LiveBookingInput,
  reconcilePrintLinesForLab,
  resolveRollPackage,
  resolveScanOptionId,
} from '../model/services';

export const INITIAL_LIVE_BOOKING_DRAFT: LiveBookingDraft = {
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

export const LIVE_SERVICE_TIER_OPTIONS = [
  { value: ServiceTier.STANDARD, label: SERVICE_TIER_LABELS[ServiceTier.STANDARD] },
  { value: ServiceTier.EXPRESS, label: SERVICE_TIER_LABELS[ServiceTier.EXPRESS] },
] as const;

export const LIVE_HANDOVER_OPTIONS = [
  {
    value: HandoverMethod.SELF_DROP_OFF,
    label: HANDOVER_METHOD_LABELS[HandoverMethod.SELF_DROP_OFF],
  },
  {
    value: HandoverMethod.PICKUP,
    label: HANDOVER_METHOD_LABELS[HandoverMethod.PICKUP],
  },
] as const;

export const LIVE_PAYMENT_OPTIONS = [
  {
    value: PaymentMethod.PAY_AT_LAB,
    label: PAYMENT_METHOD_LABELS[PaymentMethod.PAY_AT_LAB],
  },
  {
    value: PaymentMethod.ONLINE,
    label: PAYMENT_METHOD_LABELS[PaymentMethod.ONLINE],
  },
] as const;

export function isBookingDraftEmpty(draft: LiveBookingDraft): boolean {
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

export function buildBookingInputFromDraft(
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

export function validateLiveBookingInput(input: LiveBookingInput): string | null {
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

export function useBookingWizardQueries(stockSearch: string) {
  const queryClient = useQueryClient();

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
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: filmLinkQueryKeys.orders.all });
    },
  });

  return { stocksQuery, quoteMutation, submitMutation };
}
