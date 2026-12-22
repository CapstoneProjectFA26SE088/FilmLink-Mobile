import { useCallback, useState } from 'react';
import {
  type CurrentLocationOutcome,
  getCurrentDeviceCoordinates,
  type UserCoordinates,
} from '@/shared/lib';
import { raceTimeout } from './timeout';

export const LOCATION_FETCH_TIMEOUT_MS = 12_000;

export function useCurrentLocation() {
  const [locating, setLocating] = useState(false);
  const [coords, setCoords] = useState<UserCoordinates | null>(null);
  const [locationError, setLocationError] = useState<string | null>(null);

  const fetchCurrentLocation = useCallback(async (): Promise<CurrentLocationOutcome> => {
    setLocating(true);
    setLocationError(null);
    try {
      const outcome = await raceTimeout(getCurrentDeviceCoordinates(), LOCATION_FETCH_TIMEOUT_MS);
      if (outcome.kind === 'ok') {
        setCoords(outcome.coords);
      } else {
        setLocationError(outcome.message);
      }
      return outcome;
    } catch {
      const failed: CurrentLocationOutcome = {
        kind: 'failed',
        message: 'Lấy vị trí quá thời gian chờ. Vui lòng thử lại hoặc nhập địa chỉ thủ công.',
      };
      setLocationError(failed.message);
      return failed;
    } finally {
      setLocating(false);
    }
  }, []);

  const clearLocationError = useCallback(() => {
    setLocationError(null);
  }, []);

  return {
    locating,
    coords,
    locationError,
    fetchCurrentLocation,
    clearLocationError,
    setLocationError,
  };
}
