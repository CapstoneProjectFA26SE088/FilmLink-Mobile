import { isNetworkOnline } from './network-status';
import { ApiError, createNetworkProblem } from './problem-detail';

export const OFFLINE_TOGGLE_MESSAGE = 'Không có kết nối mạng. Vui lòng thử lại khi trực tuyến.';

export type TimerAdapter = {
  readonly schedule: (fn: () => void, delayMs: number) => unknown;
  readonly cancel: (handle: unknown) => void;
};

export type OptimisticToggleTriggerInput<TState, TResult> = {
  readonly entityKey: string;
  readonly baseline: TState;
  readonly desired: TState;
  readonly debounceMs: number;
  readonly isEqual?: (a: TState, b: TState) => boolean;
  readonly applyOptimistic: (desired: TState) => void;
  readonly commit: (desired: TState) => Promise<TResult>;
  readonly onCommitted?: (result: TResult, committedState: TState) => void;
  readonly onRollback: (baseline: TState, error: unknown) => void;
};

export type OptimisticToggleCoalescer = {
  trigger: <TState, TResult>(input: OptimisticToggleTriggerInput<TState, TResult>) => void;
  flush: (entityKey?: string) => Promise<void>;
  cancel: (entityKey?: string) => void;
  hasPending: (entityKey?: string) => boolean;
  getPendingCount: () => number;
};

type InternalEntry = {
  baseline: unknown;
  desired: unknown;
  debounceMs: number;
  isEqual: (a: unknown, b: unknown) => boolean;
  commit: (desired: unknown) => Promise<unknown>;
  onCommitted?: (result: unknown, committedState: unknown) => void;
  onRollback: (baseline: unknown, error: unknown) => void;
  timerHandle: unknown | null;
  inFlight: boolean;
  activePromise: Promise<void> | null;
  cancelled: boolean;
};

function createOfflineError(): ApiError {
  return new ApiError(createNetworkProblem(OFFLINE_TOGGLE_MESSAGE), 'offline');
}

function upsertEntry<TState, TResult>(
  entries: Map<string, InternalEntry>,
  input: OptimisticToggleTriggerInput<TState, TResult>,
): InternalEntry {
  const equals = (input.isEqual ?? Object.is) as (a: unknown, b: unknown) => boolean;
  const existing = entries.get(input.entityKey);
  const entry: InternalEntry = existing ?? {
    baseline: input.baseline,
    desired: input.desired,
    debounceMs: input.debounceMs,
    isEqual: equals,
    commit: input.commit as (desired: unknown) => Promise<unknown>,
    onCommitted: input.onCommitted as
      | ((result: unknown, committedState: unknown) => void)
      | undefined,
    onRollback: input.onRollback as (baseline: unknown, error: unknown) => void,
    timerHandle: null,
    inFlight: false,
    activePromise: null,
    cancelled: false,
  };
  entry.desired = input.desired;
  entry.debounceMs = input.debounceMs;
  entry.isEqual = equals;
  entry.commit = input.commit as (desired: unknown) => Promise<unknown>;
  entry.onCommitted = input.onCommitted as
    | ((result: unknown, committedState: unknown) => void)
    | undefined;
  entry.onRollback = input.onRollback as (baseline: unknown, error: unknown) => void;
  entries.set(input.entityKey, entry);
  return entry;
}

export function createOptimisticToggleCoalescer({
  timer,
  isOnline = isNetworkOnline,
}: {
  readonly timer: TimerAdapter;
  readonly isOnline?: () => boolean;
}): OptimisticToggleCoalescer {
  const entries = new Map<string, InternalEntry>();
  let currentEpoch = 0;

  const clearEntryTimer = (entry: InternalEntry): void => {
    if (entry.timerHandle !== null) {
      timer.cancel(entry.timerHandle);
      entry.timerHandle = null;
    }
  };

  const handleOfflineTrigger = <TState, TResult>(
    input: OptimisticToggleTriggerInput<TState, TResult>,
  ): void => {
    const existing = entries.get(input.entityKey);
    if (existing) {
      clearEntryTimer(existing);
      if (!existing.inFlight) {
        entries.delete(input.entityKey);
      }
    }
    input.onRollback((existing?.baseline ?? input.baseline) as TState, createOfflineError());
  };

  const dispatch = (entityKey: string): Promise<void> => {
    const entry = entries.get(entityKey);
    if (!entry || entry.cancelled) {
      return Promise.resolve();
    }
    if (entry.inFlight) {
      return entry.activePromise ?? Promise.resolve();
    }
    clearEntryTimer(entry);

    if (entry.isEqual(entry.desired, entry.baseline)) {
      entries.delete(entityKey);
      return Promise.resolve();
    }

    if (!isOnline()) {
      const rollbackBaseline = entry.baseline;
      const rollbackCb = entry.onRollback;
      entries.delete(entityKey);
      rollbackCb(rollbackBaseline, createOfflineError());
      return Promise.resolve();
    }

    const requestEpoch = currentEpoch;
    const target = entry.desired;
    entry.inFlight = true;

    const run = (async () => {
      try {
        const result = await entry.commit(target);
        if (requestEpoch !== currentEpoch || entry.cancelled) {
          return;
        }
        entry.inFlight = false;
        entry.activePromise = null;
        entry.baseline = target;

        if (entry.isEqual(entry.desired, entry.baseline)) {
          entries.delete(entityKey);
          entry.onCommitted?.(result, target);
        } else {
          await dispatch(entityKey);
        }
      } catch (error) {
        if (requestEpoch !== currentEpoch || entry.cancelled) {
          return;
        }
        entry.inFlight = false;
        entry.activePromise = null;
        const rollbackBaseline = entry.baseline;
        const rollbackCb = entry.onRollback;
        entries.delete(entityKey);
        rollbackCb(rollbackBaseline, error);
      }
    })();

    entry.activePromise = run;
    return run;
  };

  const scheduleOrDispatch = (entityKey: string, entry: InternalEntry): void => {
    if (entry.inFlight) {
      return;
    }
    if (entry.isEqual(entry.desired, entry.baseline)) {
      entries.delete(entityKey);
      return;
    }
    if (entry.debounceMs <= 0) {
      void dispatch(entityKey);
      return;
    }
    entry.timerHandle = timer.schedule(() => {
      entry.timerHandle = null;
      void dispatch(entityKey);
    }, entry.debounceMs);
  };

  const trigger = <TState, TResult>(input: OptimisticToggleTriggerInput<TState, TResult>): void => {
    if (!isOnline()) {
      handleOfflineTrigger(input);
      return;
    }
    const entry = upsertEntry(entries, input);
    input.applyOptimistic(input.desired);
    clearEntryTimer(entry);
    scheduleOrDispatch(input.entityKey, entry);
  };

  const flushEntry = (key: string): Promise<void> | null => {
    const entry = entries.get(key);
    if (!entry) {
      return null;
    }
    if (entry.inFlight) {
      return entry.activePromise;
    }
    return entry.timerHandle !== null ? dispatch(key) : null;
  };

  const flush = async (entityKey?: string): Promise<void> => {
    const keys = entityKey !== undefined ? [entityKey] : [...entries.keys()];
    const promises = keys
      .map((key) => flushEntry(key))
      .filter((promise): promise is Promise<void> => promise !== null);
    await Promise.all(promises);
  };

  const cancel = (entityKey?: string): void => {
    if (entityKey === undefined) {
      currentEpoch += 1;
      for (const entry of entries.values()) {
        entry.cancelled = true;
        clearEntryTimer(entry);
      }
      entries.clear();
      return;
    }
    const entry = entries.get(entityKey);
    if (!entry) {
      return;
    }
    entry.cancelled = true;
    clearEntryTimer(entry);
    entries.delete(entityKey);
  };

  const hasPending = (entityKey?: string): boolean =>
    entityKey !== undefined ? entries.has(entityKey) : entries.size > 0;

  return {
    trigger,
    flush,
    cancel,
    hasPending,
    getPendingCount: () => entries.size,
  };
}

export function createOptimisticIdGenerator(): () => number {
  let nextId = -1;
  return () => {
    const value = nextId;
    nextId -= 1;
    return value;
  };
}

export function isOptimisticId(id: number): boolean {
  return id < 0;
}
