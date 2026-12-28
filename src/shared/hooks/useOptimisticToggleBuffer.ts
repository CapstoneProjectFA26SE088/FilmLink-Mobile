import { useCallback, useEffect, useMemo } from 'react';
import { AppState, type AppStateStatus, Platform } from 'react-native';
import { authStore } from '@/shared/domain';
import {
  createOptimisticToggleCoalescer,
  type OptimisticToggleCoalescer,
  type OptimisticToggleTriggerInput,
  type TimerAdapter,
} from '@/shared/lib';

export const DEFAULT_TOGGLE_DEBOUNCE_MS = 300;

const browserTimerAdapter: TimerAdapter = {
  schedule: (fn, delayMs) => setTimeout(fn, delayMs),
  cancel: (handle) => clearTimeout(handle as ReturnType<typeof setTimeout>),
};

const scopedRegistry = new Map<string, OptimisticToggleCoalescer>();
let lifecycleCleanup: (() => void) | null = null;
let mountedSubscribers = 0;

export function getScopedToggleCoalescer(scope: string): OptimisticToggleCoalescer {
  const existing = scopedRegistry.get(scope);
  if (existing) {
    return existing;
  }
  const created = createOptimisticToggleCoalescer({ timer: browserTimerAdapter });
  scopedRegistry.set(scope, created);
  return created;
}

export async function flushAllOptimisticBuffers(): Promise<void> {
  const list = [...scopedRegistry.values()];
  await Promise.all(list.map((coalescer) => coalescer.flush()));
}

export function cancelAllOptimisticBuffers(): void {
  for (const coalescer of scopedRegistry.values()) {
    coalescer.cancel();
  }
  scopedRegistry.clear();
}

function attachGlobalLifecycle(): () => void {
  let lastUserId = authStore.getState().user?.id ?? null;

  const unsubscribeAuth = authStore.subscribe(() => {
    const nextUserId = authStore.getState().user?.id ?? null;
    if (nextUserId !== lastUserId) {
      lastUserId = nextUserId;
      cancelAllOptimisticBuffers();
    }
  });

  const handleAppStateChange = (nextState: AppStateStatus) => {
    if (nextState === 'background' || nextState === 'inactive') {
      void flushAllOptimisticBuffers();
    }
  };
  const appStateSubscription = AppState.addEventListener('change', handleAppStateChange);

  let handleVisibilityChange: (() => void) | null = null;
  if (Platform.OS === 'web' && typeof document !== 'undefined') {
    handleVisibilityChange = () => {
      if (document.visibilityState === 'hidden') {
        void flushAllOptimisticBuffers();
      }
    };
    document.addEventListener('visibilitychange', handleVisibilityChange);
  }

  return () => {
    unsubscribeAuth();
    appStateSubscription?.remove?.();
    if (handleVisibilityChange && typeof document !== 'undefined') {
      document.removeEventListener('visibilitychange', handleVisibilityChange);
    }
  };
}

export function useOptimisticToggleBuffer(scope: string) {
  const coalescer = useMemo(() => getScopedToggleCoalescer(scope), [scope]);

  useEffect(() => {
    mountedSubscribers += 1;
    if (!lifecycleCleanup) {
      lifecycleCleanup = attachGlobalLifecycle();
    }
    return () => {
      if (coalescer.hasPending()) {
        void coalescer.flush();
      }
      mountedSubscribers = Math.max(0, mountedSubscribers - 1);
      if (mountedSubscribers === 0 && lifecycleCleanup) {
        lifecycleCleanup();
        lifecycleCleanup = null;
      }
    };
  }, [coalescer]);

  const trigger = useCallback(
    <TState, TResult>(input: OptimisticToggleTriggerInput<TState, TResult>) => {
      coalescer.trigger(input);
    },
    [coalescer],
  );

  const flush = useCallback((entityKey?: string) => coalescer.flush(entityKey), [coalescer]);

  const cancel = useCallback((entityKey?: string) => coalescer.cancel(entityKey), [coalescer]);

  const hasPending = useCallback(
    (entityKey?: string) => coalescer.hasPending(entityKey),
    [coalescer],
  );

  return { trigger, flush, cancel, hasPending };
}
