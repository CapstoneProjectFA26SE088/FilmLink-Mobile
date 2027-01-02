import { createStore } from '@/shared/lib';

export type OtaUpdateStatus =
  | 'unsupported'
  | 'idle'
  | 'checking'
  | 'available'
  | 'downloading'
  | 'ready'
  | 'error';

export type OtaUpdateStoreState = {
  readonly status: OtaUpdateStatus;
  readonly availableUpdateId: string | null;
  readonly isRollback: boolean;
  readonly downloadProgress: number | null;
  readonly lastCheckedAt: number | null;
  readonly errorMessage: string | null;
};

const INITIAL_OTA_UPDATE_STATE: OtaUpdateStoreState = {
  status: 'idle',
  availableUpdateId: null,
  isRollback: false,
  downloadProgress: null,
  lastCheckedAt: null,
  errorMessage: null,
};

export const otaUpdateStore = createStore<OtaUpdateStoreState>(INITIAL_OTA_UPDATE_STATE);

function clampProgress(progress: number | null): number | null {
  if (progress === null || !Number.isFinite(progress)) {
    return null;
  }
  return Math.min(1, Math.max(0, progress));
}

export function hasOtaUpdateBadge(state: OtaUpdateStoreState): boolean {
  return state.status === 'available' || state.status === 'ready';
}

export function setOtaUpdateUnsupported(): void {
  otaUpdateStore.setState(() => ({
    ...INITIAL_OTA_UPDATE_STATE,
    status: 'unsupported',
  }));
}

export function setOtaUpdateChecking(): void {
  otaUpdateStore.setState((prev) => ({
    ...prev,
    status: 'checking',
    downloadProgress: null,
    errorMessage: null,
  }));
}

export function setOtaUpdateIdle(checkedAt: number): void {
  otaUpdateStore.setState(() => ({
    status: 'idle',
    availableUpdateId: null,
    isRollback: false,
    downloadProgress: null,
    lastCheckedAt: checkedAt,
    errorMessage: null,
  }));
}

export function setOtaUpdateAvailable(payload: {
  readonly updateId: string | null;
  readonly isRollback: boolean;
  readonly checkedAt: number;
}): void {
  otaUpdateStore.setState(() => ({
    status: 'available',
    availableUpdateId: payload.updateId,
    isRollback: payload.isRollback,
    downloadProgress: null,
    lastCheckedAt: payload.checkedAt,
    errorMessage: null,
  }));
}

export function setOtaUpdateDownloading(progress: number | null): void {
  otaUpdateStore.setState((prev) => ({
    ...prev,
    status: 'downloading',
    downloadProgress: clampProgress(progress),
    errorMessage: null,
  }));
}

export function setOtaUpdateReady(payload: {
  readonly updateId?: string | null;
  readonly isRollback: boolean;
  readonly checkedAt?: number;
}): void {
  otaUpdateStore.setState((prev) => ({
    ...prev,
    status: 'ready',
    availableUpdateId: payload.updateId === undefined ? prev.availableUpdateId : payload.updateId,
    isRollback: payload.isRollback,
    downloadProgress: 1,
    lastCheckedAt: payload.checkedAt === undefined ? prev.lastCheckedAt : payload.checkedAt,
    errorMessage: null,
  }));
}

export function setOtaUpdateError(message: string): void {
  otaUpdateStore.setState((prev) => ({
    ...prev,
    status: 'error',
    downloadProgress: null,
    errorMessage: message,
  }));
}

export function resetOtaUpdateStore(): void {
  otaUpdateStore.reset();
}
