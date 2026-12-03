import { useFocusEffect as rawUseFocusEffect } from 'expo-router';
import { useCallback, useRef } from 'react';

const useSafeFocusEffect: typeof rawUseFocusEffect =
  typeof rawUseFocusEffect === 'function' ? rawUseFocusEffect : () => undefined;

export function useRefreshOnFocus(onRefresh: () => unknown): void {
  const isFirstFocusRef = useRef(true);
  const refreshRef = useRef(onRefresh);
  refreshRef.current = onRefresh;

  const handleFocus = useCallback(() => {
    if (isFirstFocusRef.current) {
      isFirstFocusRef.current = false;
      return;
    }
    void Promise.resolve(refreshRef.current()).catch(() => undefined);
  }, []);

  useSafeFocusEffect(handleFocus);
}
