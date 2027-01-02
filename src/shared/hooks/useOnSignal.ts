import { useEffect, useRef } from 'react';

export type UseOnSignalOptions = {
  readonly ready?: boolean;
};

export function useOnSignal<T>(
  signal: T | null | undefined,
  onSignal: (value: T) => void,
  options?: UseOnSignalOptions,
): void {
  const ready = options?.ready ?? true;
  const lastConsumedRef = useRef<T | null | undefined>(undefined);
  const onSignalRef = useRef(onSignal);
  onSignalRef.current = onSignal;

  useEffect(() => {
    if (!ready) {
      return;
    }
    if (signal === null || signal === undefined || signal === '') {
      lastConsumedRef.current = undefined;
      return;
    }
    if (Object.is(lastConsumedRef.current, signal)) {
      return;
    }
    lastConsumedRef.current = signal;
    onSignalRef.current(signal);
  }, [ready, signal]);
}
