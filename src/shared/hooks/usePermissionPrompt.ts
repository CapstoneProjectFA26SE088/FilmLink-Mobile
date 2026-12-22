import { useCallback, useRef, useState } from 'react';
import {
  checkSensitivePermission,
  openAppPermissionSettings,
  type PermissionRationaleMode,
  requestSensitivePermission,
  type SensitivePermissionKind,
} from '@/shared/lib';

type PendingPermissionRequest = {
  readonly kind: SensitivePermissionKind;
  readonly onGranted: () => void;
  readonly onDenied?: (blocked: boolean) => void;
};

export function usePermissionPrompt() {
  const [visible, setVisible] = useState(false);
  const [kind, setKind] = useState<SensitivePermissionKind | null>(null);
  const [mode, setMode] = useState<PermissionRationaleMode>('rationale');
  const [busy, setBusy] = useState(false);
  const pendingRef = useRef<PendingPermissionRequest | null>(null);

  const closePrompt = useCallback(() => {
    const pending = pendingRef.current;
    pendingRef.current = null;
    setVisible(false);
    setBusy(false);
    if (pending?.onDenied) {
      pending.onDenied(mode === 'blocked');
    }
  }, [mode]);

  const ensurePermission = useCallback(
    async (
      targetKind: SensitivePermissionKind,
      onGranted: () => void,
      onDenied?: (blocked: boolean) => void,
    ) => {
      const status = await checkSensitivePermission(targetKind);
      if (status === 'granted') {
        onGranted();
        return;
      }
      if (status === 'unavailable') {
        onDenied?.(false);
        return;
      }
      pendingRef.current = { kind: targetKind, onGranted, onDenied };
      setKind(targetKind);
      setMode(status === 'denied_blocked' ? 'blocked' : 'rationale');
      setVisible(true);
    },
    [],
  );

  const confirmRequest = useCallback(async () => {
    const pending = pendingRef.current;
    if (!pending) {
      setVisible(false);
      return;
    }
    setBusy(true);
    const status = await requestSensitivePermission(pending.kind);
    setBusy(false);
    if (status === 'granted') {
      pendingRef.current = null;
      setVisible(false);
      pending.onGranted();
      return;
    }
    if (status === 'denied_blocked') {
      setMode('blocked');
      return;
    }
    pendingRef.current = null;
    setVisible(false);
    pending.onDenied?.(false);
  }, []);

  const handleOpenSettings = useCallback(async () => {
    setBusy(true);
    await openAppPermissionSettings();
    setBusy(false);
    pendingRef.current = null;
    setVisible(false);
  }, []);

  return {
    permissionModalProps: {
      visible,
      kind,
      mode,
      busy,
      onConfirm: () => {
        void confirmRequest();
      },
      onOpenSettings: () => {
        void handleOpenSettings();
      },
      onClose: closePrompt,
    },
    ensurePermission,
  };
}
