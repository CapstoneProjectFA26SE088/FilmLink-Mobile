import Constants, { ExecutionEnvironment } from 'expo-constants';
import * as Updates from 'expo-updates';
import { useEffect, useRef } from 'react';
import { AppState, type AppStateStatus, Platform } from 'react-native';
import {
  otaUpdateStore,
  setOtaUpdateAvailable,
  setOtaUpdateChecking,
  setOtaUpdateDownloading,
  setOtaUpdateError,
  setOtaUpdateIdle,
  setOtaUpdateReady,
  setOtaUpdateUnsupported,
} from '@/shared/domain';
import { isNetworkOnline, isRuntimeDev, networkStore, useStore } from '@/shared/lib';
import { type ThemePalette, useTheme } from '@/shared/theme';

export const OTA_CHECK_COOLDOWN_MS = 15 * 60 * 1000;

export type OtaRuntimeMetadata = {
  readonly appVersion: string;
  readonly channel: string | null;
  readonly updateId: string | null;
  readonly isEmbeddedLaunch: boolean;
  readonly isSupported: boolean;
};

let inFlightCheck: Promise<void> | null = null;
let inFlightDownload: Promise<void> | null = null;

export function resetOtaUpdateSyncState(): void {
  inFlightCheck = null;
  inFlightDownload = null;
}

export function isOtaRuntimeSupported(): boolean {
  if (Platform.OS === 'web' || isRuntimeDev() || !Updates.isEnabled) {
    return false;
  }
  return Constants.executionEnvironment !== ExecutionEnvironment.StoreClient;
}

export function getOtaRuntimeMetadata(): OtaRuntimeMetadata {
  return {
    appVersion: Constants.expoConfig?.version ?? '1.0.0',
    channel: Updates.channel ?? null,
    updateId: Updates.updateId ?? null,
    isEmbeddedLaunch: Boolean(Updates.isEmbeddedLaunch),
    isSupported: isOtaRuntimeSupported(),
  };
}

function extractManifestId(manifest: Updates.Manifest | undefined): string | null {
  if (!manifest || !('id' in manifest)) {
    return null;
  }
  return typeof manifest.id === 'string' && manifest.id.length > 0 ? manifest.id : null;
}

function extractUpdateInfoMeta(info: Updates.UpdateInfo | undefined): {
  readonly updateId: string | null;
  readonly isRollback: boolean;
} {
  if (!info) {
    return { updateId: null, isRollback: false };
  }
  return {
    updateId: info.updateId ?? null,
    isRollback: info.type === Updates.UpdateInfoType.ROLLBACK,
  };
}

export function syncNativeUpdatesSnapshot(updates: Updates.UseUpdatesReturnType): void {
  if (!isOtaRuntimeSupported()) {
    setOtaUpdateUnsupported();
    return;
  }
  if (updates.isDownloading) {
    const progress = typeof updates.downloadProgress === 'number' ? updates.downloadProgress : null;
    setOtaUpdateDownloading(progress);
    return;
  }
  if (updates.isUpdatePending) {
    setOtaUpdateReady(extractUpdateInfoMeta(updates.downloadedUpdate));
    return;
  }
  if (updates.isUpdateAvailable && otaUpdateStore.getState().status !== 'ready') {
    const meta = extractUpdateInfoMeta(updates.availableUpdate);
    const checkedAt = updates.lastCheckForUpdateTimeSinceRestart?.getTime() ?? Date.now();
    setOtaUpdateAvailable({ ...meta, checkedAt });
  }
}

async function performUpdateCheck(force: boolean): Promise<void> {
  if (force) {
    setOtaUpdateChecking();
  }
  try {
    const result = await Updates.checkForUpdateAsync();
    const checkedAt = Date.now();
    if (result.isRollBackToEmbedded) {
      setOtaUpdateAvailable({ updateId: null, isRollback: true, checkedAt });
      return;
    }
    if (result.isAvailable) {
      setOtaUpdateAvailable({
        updateId: extractManifestId(result.manifest),
        isRollback: false,
        checkedAt,
      });
      return;
    }
    setOtaUpdateIdle(checkedAt);
  } catch {
    if (force) {
      setOtaUpdateError('Không thể kiểm tra cập nhật lúc này. Vui lòng thử lại sau.');
    }
  } finally {
    inFlightCheck = null;
  }
}

export function checkForOtaUpdate(
  options: { readonly force?: boolean; readonly now?: number } = {},
): Promise<void> {
  const force = options.force ?? false;
  const now = options.now ?? Date.now();

  if (!isOtaRuntimeSupported()) {
    setOtaUpdateUnsupported();
    return Promise.resolve();
  }
  if (!isNetworkOnline()) {
    if (force) {
      setOtaUpdateError('Không có kết nối mạng. Vui lòng thử lại khi thiết bị trực tuyến.');
    }
    return Promise.resolve();
  }
  const current = otaUpdateStore.getState();
  if (current.status === 'downloading' || current.status === 'ready') {
    return Promise.resolve();
  }
  if (
    !force &&
    current.lastCheckedAt !== null &&
    now - current.lastCheckedAt < OTA_CHECK_COOLDOWN_MS
  ) {
    return Promise.resolve();
  }
  if (inFlightCheck) {
    return inFlightCheck;
  }
  inFlightCheck = performUpdateCheck(force);
  return inFlightCheck;
}

async function performUpdateDownload(previousUpdateId: string | null): Promise<void> {
  setOtaUpdateDownloading(0);
  try {
    const result = await Updates.fetchUpdateAsync();
    const checkedAt = Date.now();
    if (result.isRollBackToEmbedded) {
      setOtaUpdateReady({ updateId: null, isRollback: true, checkedAt });
      return;
    }
    if (result.isNew) {
      setOtaUpdateReady({
        updateId: extractManifestId(result.manifest) ?? previousUpdateId,
        isRollback: false,
        checkedAt,
      });
      return;
    }
    setOtaUpdateIdle(checkedAt);
  } catch {
    setOtaUpdateError('Tải bản cập nhật thất bại. Vui lòng thử lại.');
  } finally {
    inFlightDownload = null;
  }
}

export function downloadOtaUpdate(): Promise<void> {
  if (!isOtaRuntimeSupported()) {
    setOtaUpdateUnsupported();
    return Promise.resolve();
  }
  if (!isNetworkOnline()) {
    setOtaUpdateError('Không có kết nối mạng để tải bản cập nhật.');
    return Promise.resolve();
  }
  const current = otaUpdateStore.getState();
  if (current.status === 'ready') {
    return Promise.resolve();
  }
  if (inFlightDownload) {
    return inFlightDownload;
  }
  inFlightDownload = performUpdateDownload(current.availableUpdateId);
  return inFlightDownload;
}

export async function reloadToApplyOtaUpdate(
  palette: Pick<ThemePalette, 'background' | 'brand'>,
): Promise<void> {
  if (!isOtaRuntimeSupported()) {
    return;
  }
  try {
    await Updates.reloadAsync({
      reloadScreenOptions: {
        backgroundColor: palette.background,
        spinner: { color: palette.brand },
      },
    });
  } catch {
    setOtaUpdateError(
      'Không thể khởi động lại ứng dụng lúc này. Bản cập nhật sẽ áp dụng ở lần mở tiếp theo.',
    );
  }
}

export function useOtaUpdateSync(): void {
  const updates = Updates.useUpdates();
  const wasBackgroundedRef = useRef(false);

  useEffect(() => {
    syncNativeUpdatesSnapshot(updates);
  }, [updates]);

  useEffect(() => {
    if (!isOtaRuntimeSupported()) {
      setOtaUpdateUnsupported();
      return;
    }
    void checkForOtaUpdate({ force: false });

    const subscription = AppState.addEventListener('change', (nextState: AppStateStatus) => {
      if (nextState !== 'active') {
        wasBackgroundedRef.current = true;
        return;
      }
      if (wasBackgroundedRef.current) {
        wasBackgroundedRef.current = false;
        void checkForOtaUpdate({ force: false });
      }
    });

    return () => {
      subscription.remove();
    };
  }, []);
}

export function useOtaUpdateActions() {
  const state = useStore(otaUpdateStore, (s) => s);
  const isOnline = useStore(networkStore, (s) => s.isOnline);
  const { palette } = useTheme();
  const metadata = getOtaRuntimeMetadata();

  return {
    state,
    isOnline,
    metadata,
    checkForUpdateNow: () => checkForOtaUpdate({ force: true }),
    downloadAvailableUpdate: () => downloadOtaUpdate(),
    applyDownloadedUpdate: () => reloadToApplyOtaUpdate(palette),
  };
}
