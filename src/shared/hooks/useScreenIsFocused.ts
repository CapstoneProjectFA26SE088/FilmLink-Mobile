import { useFocusEffect as rawUseFocusEffect, useIsFocused as rawUseIsFocused } from 'expo-router';
import { useCallback, useState } from 'react';

const hasNativeIsFocused = typeof rawUseIsFocused === 'function';
const useSafeFocusEffect: typeof rawUseFocusEffect =
  typeof rawUseFocusEffect === 'function' ? rawUseFocusEffect : () => undefined;

function useNativeFocusSafe(): boolean {
  try {
    return rawUseIsFocused();
  } catch {
    return false;
  }
}

function useFocusEffectFallback(): boolean {
  const [focused, setFocused] = useState(false);

  const handleFocus = useCallback(() => {
    setFocused(true);
    return () => {
      setFocused(false);
    };
  }, []);

  useSafeFocusEffect(handleFocus);

  return focused;
}

export const useScreenIsFocused: () => boolean = hasNativeIsFocused
  ? useNativeFocusSafe
  : useFocusEffectFallback;
