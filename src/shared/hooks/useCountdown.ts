import { useCallback, useEffect, useState } from 'react';
import { AppState, Platform } from 'react-native';

export type UseCountdownResult = {
  readonly seconds: number;
  readonly isExpired: boolean;
  readonly restart: (nextSeconds?: number) => void;
};

function computeRemainingSeconds(expiresAtMs: number | null): number {
  if (expiresAtMs === null) {
    return 0;
  }
  return Math.max(0, Math.ceil((expiresAtMs - Date.now()) / 1000));
}

function toInitialDeadline(initialSeconds: number): number | null {
  const safe = Math.max(0, Math.ceil(initialSeconds));
  return safe > 0 ? Date.now() + safe * 1000 : null;
}

export function useCountdown(initialSeconds: number): UseCountdownResult {
  const [expiresAtMs, setExpiresAtMs] = useState<number | null>(() =>
    toInitialDeadline(initialSeconds),
  );
  const [seconds, setSeconds] = useState(() => Math.max(0, Math.ceil(initialSeconds)));

  useEffect(() => {
    if (expiresAtMs === null) {
      return;
    }

    const sync = () => {
      const remaining = computeRemainingSeconds(expiresAtMs);
      setSeconds(remaining);
    };

    const timer = setInterval(sync, 1000);
    const appStateSub = AppState.addEventListener('change', (state) => {
      if (state === 'active') {
        sync();
      }
    });

    let cleanupWeb: (() => void) | undefined;
    if (Platform.OS === 'web' && typeof document !== 'undefined' && typeof window !== 'undefined') {
      const onVisibilityChange = () => {
        if (document.visibilityState === 'visible') {
          sync();
        }
      };
      document.addEventListener('visibilitychange', onVisibilityChange);
      window.addEventListener('focus', sync);
      cleanupWeb = () => {
        document.removeEventListener('visibilitychange', onVisibilityChange);
        window.removeEventListener('focus', sync);
      };
    }

    return () => {
      clearInterval(timer);
      appStateSub.remove();
      cleanupWeb?.();
    };
  }, [expiresAtMs]);

  const restart = useCallback(
    (nextSeconds = initialSeconds) => {
      const safe = Math.max(0, Math.ceil(nextSeconds));
      setSeconds(safe);
      setExpiresAtMs(safe > 0 ? Date.now() + safe * 1000 : null);
    },
    [initialSeconds],
  );

  return { seconds, isExpired: seconds <= 0, restart };
}
