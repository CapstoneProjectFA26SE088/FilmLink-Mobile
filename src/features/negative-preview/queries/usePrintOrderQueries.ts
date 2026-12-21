import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  CATALOG_STALE_TIME_MS,
  type CreatePreviewPrintOrderRequest,
  filmLinkApi,
  filmLinkQueryKeys,
  type LabPrintPriceTierResponse,
  ORDER_STALE_TIME_MS,
  type PrintSizeResponse,
  type QuotePreviewPrintOrderRequest,
} from '@/shared/api';
import { CatalogStatus } from '@/shared/domain';
import { filterSupportedPrintSizes } from '../model/negative-preview';

export const PRINT_ORDER_LAB_PAGE_SIZE = 20;

export function resolveAvailablePrintSizes(
  filmLabId: number | null,
  allSizes: readonly PrintSizeResponse[],
  priceTiers: readonly LabPrintPriceTierResponse[],
): readonly PrintSizeResponse[] {
  return filmLabId !== null
    ? filterSupportedPrintSizes(allSizes, priceTiers)
    : allSizes.filter((size) => size.status === CatalogStatus.ACTIVE);
}

export function usePrintOrderQueries({
  sessionId,
  filmLabId,
}: {
  readonly sessionId: number;
  readonly filmLabId: number | null;
}) {
  const queryClient = useQueryClient();

  const labsQuery = useQuery({
    queryKey: filmLinkQueryKeys.labs.list({ size: PRINT_ORDER_LAB_PAGE_SIZE }),
    queryFn: () => filmLinkApi.searchPublicFilmLabs({ size: PRINT_ORDER_LAB_PAGE_SIZE }),
    staleTime: CATALOG_STALE_TIME_MS,
  });

  const printSizesQuery = useQuery({
    queryKey: filmLinkQueryKeys.catalogs.printSizes(),
    queryFn: () => filmLinkApi.fetchPrintSizes(),
    staleTime: CATALOG_STALE_TIME_MS,
  });

  const labPricesQuery = useQuery({
    queryKey: filmLinkQueryKeys.labs.printPrices(filmLabId ?? 0),
    queryFn: () => filmLinkApi.fetchLabPrintPrices(filmLabId ?? 0),
    enabled: filmLabId !== null,
    staleTime: ORDER_STALE_TIME_MS,
  });

  const quoteMutation = useMutation({
    mutationFn: (payload: QuotePreviewPrintOrderRequest) =>
      filmLinkApi.quoteNegativePreviewPrintOrder(sessionId, payload),
  });

  const submitMutation = useMutation({
    mutationFn: (payload: CreatePreviewPrintOrderRequest) =>
      filmLinkApi.createNegativePreviewPrintOrder(sessionId, payload),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: filmLinkQueryKeys.orders.all });
    },
  });

  const labs = labsQuery.data?.content ?? [];
  const priceTiers = labPricesQuery.data ?? [];
  const supportedSizes = resolveAvailablePrintSizes(
    filmLabId,
    printSizesQuery.data ?? [],
    priceTiers,
  );

  return {
    labsQuery,
    printSizesQuery,
    labPricesQuery,
    quoteMutation,
    submitMutation,
    labs,
    priceTiers,
    supportedSizes,
  };
}
