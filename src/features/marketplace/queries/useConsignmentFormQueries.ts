import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  type ConsignmentBookingResponse,
  createConsignmentBooking,
  fetchLabConsignmentSlots,
  fetchMyPayoutAccount,
  filmLinkQueryKeys,
  searchPublicFilmLabs,
} from '@/shared/api';
import { type ConsignmentDraft, ConsignmentItemType, ErrorCode } from '@/shared/domain';
import { hasErrorCode } from '@/shared/lib';

export function createInitialConsignmentDraft(todayVn: string): ConsignmentDraft {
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

export function isConsignmentDraftEmpty(draft: ConsignmentDraft): boolean {
  return (
    draft.filmLabId === null &&
    draft.slotStartAt === null &&
    draft.itemName.trim().length === 0 &&
    draft.sellerDescription.trim().length === 0 &&
    draft.desiredPriceText.trim().length === 0
  );
}

export function useConsignmentFormQueries({
  isAuthenticated,
  filmLabId,
  activeBookingDate,
  onBookingSuccess,
  onBookingError,
}: {
  readonly isAuthenticated: boolean;
  readonly filmLabId: number | null;
  readonly activeBookingDate: string;
  readonly onBookingSuccess: (booking: ConsignmentBookingResponse) => Promise<void>;
  readonly onBookingError: (error: unknown) => Promise<void>;
}) {
  const queryClient = useQueryClient();

  const payoutAccountQuery = useQuery({
    queryKey: filmLinkQueryKeys.payoutAccount.me(),
    queryFn: fetchMyPayoutAccount,
    enabled: isAuthenticated,
    retry: false,
  });

  const labsQuery = useQuery({
    queryKey: filmLinkQueryKeys.labs.list({ size: 100 }),
    queryFn: () => searchPublicFilmLabs({ size: 100 }),
  });

  const slotsQuery = useQuery({
    queryKey: filmLinkQueryKeys.marketplace.slots(filmLabId ?? 0, activeBookingDate),
    queryFn: () => fetchLabConsignmentSlots(filmLabId ?? 0, activeBookingDate),
    enabled: filmLabId !== null && activeBookingDate.length > 0,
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
    onSuccess: onBookingSuccess,
    onError: async (error) => {
      await onBookingError(error);
      if (hasErrorCode(error, ErrorCode.CONSIGNMENT_SLOT_FULL) && filmLabId !== null) {
        void queryClient.invalidateQueries({
          queryKey: filmLinkQueryKeys.marketplace.slots(filmLabId, activeBookingDate),
        });
      }
    },
  });

  return { payoutAccountQuery, labsQuery, slotsQuery, bookingMutation };
}
