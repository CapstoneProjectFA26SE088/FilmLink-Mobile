import type { PickedNegativeAsset } from '@/shared/lib';
import { createStore } from '@/shared/lib';
import type { HandoverMethod, ServiceTier } from '../enums';

export type FeedComposerSeed = {
  readonly asset: PickedNegativeAsset;
  readonly filmStockName: string | null;
  readonly camera: string | null;
};

export type ReorderRollSeed = {
  readonly servicePackageId: number;
  readonly scanOptionId: number | null;
  readonly filmStockId: number | null;
  readonly filmStockNameText: string;
  readonly exposureCount: number;
  readonly shootingIso: number;
  readonly pushPullStops: number;
};

export type ReorderBookingSeed = {
  readonly sourceOrderId: number;
  readonly labId: number;
  readonly serviceTier: ServiceTier;
  readonly handoverMethod: HandoverMethod;
  readonly pickupAddress?: string;
  readonly pickupDistrict?: string;
  readonly pickupProvince?: string;
  readonly pickupPhone?: string;
  readonly customerNote?: string;
  readonly rolls: readonly ReorderRollSeed[];
};

export type HandoffStoreState = {
  readonly pendingFeedComposerSeed: FeedComposerSeed | null;
  readonly pendingReorderSeed: ReorderBookingSeed | null;
};

export const handoffStore = createStore<HandoffStoreState>({
  pendingFeedComposerSeed: null,
  pendingReorderSeed: null,
});

export function setPendingFeedComposerSeed(seed: FeedComposerSeed | null): void {
  handoffStore.setState((prev) => ({
    ...prev,
    pendingFeedComposerSeed: seed,
  }));
}

export function consumePendingFeedComposerSeed(): FeedComposerSeed | null {
  const current = handoffStore.getState().pendingFeedComposerSeed;
  if (!current) {
    return null;
  }
  handoffStore.setState((prev) => ({
    ...prev,
    pendingFeedComposerSeed: null,
  }));
  return current;
}

export function setPendingReorderSeed(seed: ReorderBookingSeed | null): void {
  handoffStore.setState((prev) => ({
    ...prev,
    pendingReorderSeed: seed,
  }));
}

export function consumePendingReorderSeed(expectedOrderId?: number): ReorderBookingSeed | null {
  const current = handoffStore.getState().pendingReorderSeed;
  if (!current) {
    return null;
  }
  if (expectedOrderId !== undefined && current.sourceOrderId !== expectedOrderId) {
    return null;
  }
  handoffStore.setState((prev) => ({
    ...prev,
    pendingReorderSeed: null,
  }));
  return current;
}

export function clearHandoffStore(): void {
  handoffStore.setState({
    pendingFeedComposerSeed: null,
    pendingReorderSeed: null,
  });
}
