import { useMutation, useQuery } from '@tanstack/react-query';
import { filmLinkApi, filmLinkQueryKeys, ORDER_STALE_TIME_MS } from '@/shared/api';
import type { SimulationFormatPreset } from '@/shared/domain';
import type { PickedNegativeAsset } from '@/shared/lib';
import type { SimulationPushPullStop } from '../model/simulation';

export function toSimulationUploadFile(asset: PickedNegativeAsset) {
  return {
    uri: asset.uri,
    name: asset.name,
    type: asset.mimeType,
    blob: asset.blob,
  };
}

export function useFilmSimulationQueries({
  isAuthenticated,
  selectedStockId,
  formatPreset,
  pushPullStops,
}: {
  readonly isAuthenticated: boolean;
  readonly selectedStockId: number | null;
  readonly formatPreset: SimulationFormatPreset;
  readonly pushPullStops: SimulationPushPullStop;
}) {
  const stocksQuery = useQuery({
    queryKey: filmLinkQueryKeys.ai.simulationFilmStocks(),
    queryFn: () => filmLinkApi.fetchSimulationFilmStocks(),
    enabled: isAuthenticated,
    staleTime: ORDER_STALE_TIME_MS,
  });

  const stocks = stocksQuery.data ?? [];
  const activeStockId = selectedStockId ?? stocks[0]?.filmStockId ?? null;

  const createMutation = useMutation({
    mutationFn: (asset: PickedNegativeAsset) =>
      filmLinkApi.createFilmSimulation(
        {
          filmStockId: activeStockId ?? 0,
          formatPreset,
          pushPullStops,
        },
        toSimulationUploadFile(asset),
      ),
  });

  return { stocksQuery, stocks, activeStockId, createMutation };
}
