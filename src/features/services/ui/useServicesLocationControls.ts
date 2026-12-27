import { useCallback } from 'react';
import type { LabSelectionDraft } from '@/shared/domain';
import { useCurrentLocation, usePermissionPrompt } from '@/shared/hooks';
import type { UserCoordinates } from '@/shared/lib';
import type { DirectoryFilterValues } from '../model/directory-filters';
import { applyUserLocationToFilters } from '../model/location';

export function useServicesLocationControls({
  setAppliedFilters,
  updateDraft,
}: {
  readonly setAppliedFilters: React.Dispatch<React.SetStateAction<DirectoryFilterValues>>;
  readonly updateDraft: (updater: (prev: LabSelectionDraft) => LabSelectionDraft) => void;
}) {
  const { locating, locationError, fetchCurrentLocation, clearLocationError, setLocationError } =
    useCurrentLocation();
  const { permissionModalProps, ensurePermission } = usePermissionPrompt();

  const requestCurrentLocation = useCallback(
    (onResolved?: (coords: UserCoordinates) => void) => {
      void ensurePermission(
        'location',
        () => {
          void (async () => {
            const outcome = await fetchCurrentLocation();
            if (outcome.kind !== 'ok') {
              return;
            }
            if (onResolved) {
              onResolved(outcome.coords);
              return;
            }
            setAppliedFilters((prev) => {
              const next = applyUserLocationToFilters(prev, outcome.coords);
              updateDraft((draft) => ({ ...draft, ...next }));
              return next;
            });
          })();
        },
        (blocked) => {
          if (!blocked) {
            setLocationError('Bạn cần cấp quyền vị trí để tìm Phòng Lab gần nhất.');
          }
        },
      );
    },
    [ensurePermission, fetchCurrentLocation, setAppliedFilters, setLocationError, updateDraft],
  );

  return {
    locating,
    locationError,
    permissionModalProps,
    clearLocationError,
    requestCurrentLocation,
  };
}
