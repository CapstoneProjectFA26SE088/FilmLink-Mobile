import { useFocusEffect as rawUseFocusEffect } from 'expo-router';
import { useCallback, useRef } from 'react';

const useSafeFocusEffect: typeof rawUseFocusEffect =
  typeof rawUseFocusEffect === 'function' ? rawUseFocusEffect : () => undefined;

export const DEFAULT_FOCUS_REFRESH_INTERVAL_MS = 15_000;

export type UseRefreshOnFocusOptions = {
  readonly minIntervalMs?: number;
};

export function useRefreshOnFocus(
  onRefresh: () => unknown,
  options?: UseRefreshOnFocusOptions,
): void {
  const minIntervalMs = options?.minIntervalMs ?? DEFAULT_FOCUS_REFRESH_INTERVAL_MS;
  const isFirstFocusRef = useRef(true);
  const lastRefreshAtRef = useRef<number>(Date.now());
  const refreshRef = useRef(onRefresh);
  refreshRef.current = onRefresh;

  const handleFocus = useCallback(() => {
    if (isFirstFocusRef.current) {
      isFirstFocusRef.current = false;
      lastRefreshAtRef.current = Date.now();
      return undefined;
    }
    const now = Date.now();
    if (now - lastRefreshAtRef.current < minIntervalMs) {
      return undefined;
    }
    const frameId = requestAnimationFrame(() => {
      lastRefreshAtRef.current = Date.now();
      void Promise.resolve(refreshRef.current()).catch(() => undefined);
    });
    return () => {
      cancelAnimationFrame(frameId);
    };
  }, [minIntervalMs]);

  useSafeFocusEffect(handleFocus);
}
