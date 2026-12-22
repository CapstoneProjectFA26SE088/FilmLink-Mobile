import { useFocusEffect as rawUseFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';

const useSafeFocusEffect: typeof rawUseFocusEffect =
  typeof rawUseFocusEffect === 'function' ? rawUseFocusEffect : () => undefined;

export function useScreenIsFocused(): boolean {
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
