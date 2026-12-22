import { useCallback, useState } from 'react';
import type { LabSelectionDraft } from '@/shared/domain';
import { useCurrentLocation, usePermissionPrompt } from '@/shared/hooks';
import type { DirectoryFilterValues } from '../model/directory-filters';
import { applyUserLocationToFilters, clearUserLocationFromFilters } from '../model/location';

export function useServicesLocationControls({
  appliedFilters,
  setAppliedFilters,
  updateDraft,
}: {
  readonly appliedFilters: DirectoryFilterValues;
  readonly setAppliedFilters: React.Dispatch<React.SetStateAction<DirectoryFilterValues>>;
  readonly updateDraft: (updater: (prev: LabSelectionDraft) => LabSelectionDraft) => void;
}) {
  const [viewMode, setViewMode] = useState<'list' | 'map'>('list');
  const { locating, locationError, fetchCurrentLocation, clearLocationError, setLocationError } =
    useCurrentLocation();
  const { permissionModalProps, ensurePermission } = usePermissionPrompt();

  const requestCurrentLocation = useCallback(() => {
    void ensurePermission(
      'location',
      () => {
        void (async () => {
          const outcome = await fetchCurrentLocation();
          if (outcome.kind !== 'ok') {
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
  }, [ensurePermission, fetchCurrentLocation, setAppliedFilters, setLocationError, updateDraft]);

  const clearLocation = useCallback(() => {
    clearLocationError();
    setAppliedFilters((prev) => {
      const next = clearUserLocationFromFilters(prev);
      updateDraft((draft) => ({ ...draft, ...next }));
      return next;
    });
  }, [clearLocationError, setAppliedFilters, updateDraft]);

  const changeViewMode = useCallback(
    (nextMode: 'list' | 'map') => {
      setViewMode(nextMode);
      if (
        nextMode === 'map' &&
        (typeof appliedFilters.lat !== 'number' || typeof appliedFilters.lng !== 'number')
      ) {
        requestCurrentLocation();
      }
    },
    [appliedFilters.lat, appliedFilters.lng, requestCurrentLocation],
  );

  return {
    viewMode,
    locating,
    locationError,
    permissionModalProps,
    clearLocationError,
    requestCurrentLocation,
    clearLocation,
    changeViewMode,
  };
}
