import { focusManager, onlineManager, QueryClientContext } from '@tanstack/react-query';
import * as Network from 'expo-network';
import { useContext, useEffect, useRef } from 'react';
import { AppState, type AppStateStatus, Platform } from 'react-native';
import {
  ACCOUNT_FOREGROUND_SYNC_MIN_GAP_MS,
  filmLinkApi,
  filmLinkQueryKeys,
  sessionManager,
} from '@/shared/api';
import { authStore, setAuthUser } from '@/shared/domain';
import { networkStore, setNetworkOnline, useStore } from '@/shared/lib';
import { accountResponseToUser } from './useSessionBootstrap';

export function resolveNetworkOnline(state: Network.NetworkState): boolean {
  if (state.isConnected === false || state.isInternetReachable === false) {
    return false;
  }
  if (Platform.OS === 'web' && typeof navigator !== 'undefined' && navigator.onLine === false) {
    return false;
  }
  return true;
}

export function applyConnectivityState(isOnline: boolean): void {
  setNetworkOnline(isOnline);
  onlineManager.setOnline(isOnline);
}

export function useNetworkStatus(): boolean {
  return useStore(networkStore, (state) => state.isOnline);
}

export function useQueryLifecycleSync(): void {
  const queryClient = useContext(QueryClientContext);
  const lastAccountSyncAtRef = useRef<number>(Date.now());
  const wasBackgroundedRef = useRef(false);

  useEffect(() => {
    let active = true;

    const syncAccountOnResume = () => {
      if (!sessionManager.getSession() || !authStore.getState().isAuthenticated) {
        return;
      }
      const now = Date.now();
      if (now - lastAccountSyncAtRef.current < ACCOUNT_FOREGROUND_SYNC_MIN_GAP_MS) {
        return;
      }
      lastAccountSyncAtRef.current = now;
      void filmLinkApi
        .getMyAccount()
        .then((profile) => {
          if (!active || !sessionManager.getSession()) {
            return;
          }
          setAuthUser(accountResponseToUser(profile));
          queryClient?.setQueryData(filmLinkQueryKeys.accounts.me(), profile);
        })
        .catch(() => undefined);
    };

    const handleFocusChange = (focused: boolean) => {
      focusManager.setFocused(focused);
      if (!focused) {
        wasBackgroundedRef.current = true;
        return;
      }
      if (wasBackgroundedRef.current) {
        wasBackgroundedRef.current = false;
        syncAccountOnResume();
      }
    };

    const appStateSubscription = AppState.addEventListener(
      'change',
      (nextState: AppStateStatus) => {
        handleFocusChange(nextState === 'active');
      },
    );

    void Network.getNetworkStateAsync()
      .then((state) => {
        if (active) {
          applyConnectivityState(resolveNetworkOnline(state));
        }
      })
      .catch(() => undefined);

    const networkSubscription = Network.addNetworkStateListener((state) => {
      if (active) {
        applyConnectivityState(resolveNetworkOnline(state));
      }
    });

    const cleanupWeb = attachWebLifecycleListeners(handleFocusChange, () => active);

    return () => {
      active = false;
      appStateSubscription.remove();
      networkSubscription.remove();
      cleanupWeb();
    };
  }, [queryClient]);
}

function attachWebLifecycleListeners(
  onFocusChange: (focused: boolean) => void,
  isActive: () => boolean,
): () => void {
  if (Platform.OS !== 'web' || typeof window === 'undefined' || typeof document === 'undefined') {
    return () => undefined;
  }

  const handleVisibility = () => {
    onFocusChange(document.visibilityState !== 'hidden');
  };
  const handleWindowFocus = () => {
    onFocusChange(true);
  };
  const handleWindowBlur = () => {
    onFocusChange(false);
  };
  const handleOnline = () => {
    if (isActive()) {
      applyConnectivityState(true);
    }
  };
  const handleOffline = () => {
    if (isActive()) {
      applyConnectivityState(false);
    }
  };

  document.addEventListener('visibilitychange', handleVisibility);
  window.addEventListener('focus', handleWindowFocus);
  window.addEventListener('blur', handleWindowBlur);
  window.addEventListener('online', handleOnline);
  window.addEventListener('offline', handleOffline);

  return () => {
    document.removeEventListener('visibilitychange', handleVisibility);
    window.removeEventListener('focus', handleWindowFocus);
    window.removeEventListener('blur', handleWindowBlur);
    window.removeEventListener('online', handleOnline);
    window.removeEventListener('offline', handleOffline);
  };
}
