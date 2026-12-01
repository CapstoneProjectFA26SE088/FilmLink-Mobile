import type { FetchFn } from '@/shared/api';

export const DEFAULT_API_TIMEOUT_MS = 20_000;

export async function raceTimeout<T>(
  promise: Promise<T>,
  timeoutMs: number,
  timeoutMessage = 'Request timed out',
): Promise<T> {
  if (timeoutMs <= 0) {
    return promise;
  }
  let timer: ReturnType<typeof setTimeout> | null = null;
  const timeoutPromise = new Promise<never>((_, reject) => {
    timer = setTimeout(() => {
      reject(new Error(timeoutMessage));
    }, timeoutMs);
  });
  try {
    return await Promise.race([promise, timeoutPromise]);
  } finally {
    if (timer !== null) {
      clearTimeout(timer);
    }
  }
}

export function createTimeoutFetch(
  timeoutMs: number = DEFAULT_API_TIMEOUT_MS,
  baseFetch: FetchFn = (input, init) => fetch(input, init),
): FetchFn {
  return async (input, init) => {
    if (timeoutMs <= 0) {
      return baseFetch(input, init);
    }
    const controller = new AbortController();
    const externalSignal = init?.signal;
    if (externalSignal?.aborted) {
      controller.abort();
    }
    const onExternalAbort = () => controller.abort();
    externalSignal?.addEventListener('abort', onExternalAbort, { once: true });
    let timedOut = false;
    const timer = setTimeout(() => {
      timedOut = true;
      controller.abort();
    }, timeoutMs);
    try {
      return await baseFetch(input, { ...init, signal: controller.signal });
    } catch (error) {
      if (timedOut) {
        throw new Error('Request timed out');
      }
      throw error;
    } finally {
      clearTimeout(timer);
      externalSignal?.removeEventListener('abort', onExternalAbort);
    }
  };
}
