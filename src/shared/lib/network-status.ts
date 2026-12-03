import { createStore } from './store';

export type NetworkStatusState = {
  readonly isOnline: boolean;
};

export const networkStore = createStore<NetworkStatusState>({
  isOnline: true,
});

export function setNetworkOnline(isOnline: boolean): void {
  if (networkStore.getState().isOnline !== isOnline) {
    networkStore.setState({ isOnline });
  }
}

export function isNetworkOnline(): boolean {
  return networkStore.getState().isOnline;
}
