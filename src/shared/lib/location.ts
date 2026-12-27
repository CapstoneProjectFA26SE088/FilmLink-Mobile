import * as Location from 'expo-location';
import { Platform } from 'react-native';

export type UserCoordinates = {
  readonly latitude: number;
  readonly longitude: number;
};

export type CurrentLocationOutcome =
  | { readonly kind: 'ok'; readonly coords: UserCoordinates }
  | { readonly kind: 'services_disabled'; readonly message: string }
  | { readonly kind: 'failed'; readonly message: string };

export type ResolvedReverseAddress = {
  readonly formattedAddress: string;
  readonly district: string;
  readonly province: string;
  readonly latitude: number;
  readonly longitude: number;
  readonly source: 'backend' | 'device';
};

export type ReverseGeocodeInput = {
  readonly lat: number;
  readonly lng: number;
  readonly isAuthenticated: boolean;
  readonly beReverseGeocode: (params: { readonly lat: number; readonly lng: number }) => Promise<{
    readonly formattedAddress: string;
    readonly district?: string | null;
    readonly ward?: string | null;
    readonly province?: string | null;
    readonly latitude: number;
    readonly longitude: number;
  }>;
  readonly osReverseGeocode?: (
    lat: number,
    lng: number,
  ) => Promise<readonly Location.LocationGeocodedAddress[]>;
  readonly platform?: string;
};

export function formatDistanceKm(distanceKm: number | null | undefined): string | null {
  if (typeof distanceKm !== 'number' || !Number.isFinite(distanceKm) || distanceKm < 0) {
    return null;
  }
  if (distanceKm < 1) {
    return `${Math.round(distanceKm * 1000)} m`;
  }
  return `${distanceKm.toFixed(1)} km`;
}

export function calculateDistanceKm(from: UserCoordinates, to: UserCoordinates): number {
  if (from.latitude === to.latitude && from.longitude === to.longitude) {
    return 0;
  }
  const toRadians = (degrees: number) => (degrees * Math.PI) / 180;
  const deltaLat = toRadians(to.latitude - from.latitude);
  const deltaLng = toRadians(to.longitude - from.longitude);
  const lat1 = toRadians(from.latitude);
  const lat2 = toRadians(to.latitude);
  const sinHalfLat = Math.sin(deltaLat / 2);
  const sinHalfLng = Math.sin(deltaLng / 2);
  const a = sinHalfLat * sinHalfLat + Math.cos(lat1) * Math.cos(lat2) * sinHalfLng * sinHalfLng;
  const clamped = Math.min(1, Math.max(0, a));
  return 2 * 6371 * Math.atan2(Math.sqrt(clamped), Math.sqrt(1 - clamped));
}

export function buildGoogleMapsSearchUrl(query: string): string {
  return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(query.trim())}`;
}

export function buildGoogleMapsDirectionsUrl({
  lat,
  lng,
  destination = false,
}: {
  readonly lat: number;
  readonly lng: number;
  readonly destination?: boolean;
}): string {
  const coords = `${lat.toFixed(6)},${lng.toFixed(6)}`;
  if (destination) {
    return `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(coords)}`;
  }
  return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(coords)}`;
}

export function normalizeOsGeocodedAddress(
  lat: number,
  lng: number,
  items: readonly Location.LocationGeocodedAddress[],
): ResolvedReverseAddress | null {
  const first = items[0];
  if (!first) {
    return null;
  }
  const streetPart = [first.streetNumber, first.street].filter(Boolean).join(' ').trim();
  const baseLine = streetPart || first.name?.trim() || '';
  const district = first.subregion?.trim() || first.district?.trim() || '';
  const province = first.region?.trim() || first.city?.trim() || '';
  const formattedAddress =
    first.formattedAddress?.trim() ||
    [baseLine, district, province].filter(Boolean).join(', ').trim();
  if (!formattedAddress) {
    return null;
  }
  return {
    formattedAddress: formattedAddress.slice(0, 255),
    district: district.slice(0, 100),
    province: province.slice(0, 100),
    latitude: lat,
    longitude: lng,
    source: 'device',
  };
}

export async function getCurrentDeviceCoordinates(
  platform: string = Platform.OS,
): Promise<CurrentLocationOutcome> {
  try {
    if (platform !== 'web') {
      const enabled = await Location.hasServicesEnabledAsync();
      if (!enabled) {
        return {
          kind: 'services_disabled',
          message:
            'Dịch vụ định vị (GPS) đang tắt. Vui lòng bật vị trí trên thiết bị để tìm Lab gần nhất.',
        };
      }
    }
    const position = await Location.getCurrentPositionAsync({
      accuracy: Location.Accuracy.Balanced,
    });
    const { latitude, longitude } = position.coords;
    if (!Number.isFinite(latitude) || !Number.isFinite(longitude)) {
      return {
        kind: 'failed',
        message: 'Không thể đọc tọa độ GPS hợp lệ. Vui lòng thử lại hoặc nhập địa chỉ thủ công.',
      };
    }
    return { kind: 'ok', coords: { latitude, longitude } };
  } catch {
    return {
      kind: 'failed',
      message: 'Không thể lấy vị trí hiện tại. Vui lòng thử lại hoặc nhập địa chỉ thủ công.',
    };
  }
}

export async function reverseGeocodeWithFallback({
  lat,
  lng,
  isAuthenticated,
  beReverseGeocode,
  osReverseGeocode = (latitude, longitude) => Location.reverseGeocodeAsync({ latitude, longitude }),
  platform = Platform.OS,
}: ReverseGeocodeInput): Promise<ResolvedReverseAddress | null> {
  if (isAuthenticated) {
    try {
      const beResult = await beReverseGeocode({ lat, lng });
      const formattedAddress = beResult.formattedAddress.trim();
      if (formattedAddress) {
        return {
          formattedAddress: formattedAddress.slice(0, 255),
          district: (beResult.district?.trim() || beResult.ward?.trim() || '').slice(0, 100),
          province: (beResult.province?.trim() || '').slice(0, 100),
          latitude: beResult.latitude,
          longitude: beResult.longitude,
          source: 'backend',
        };
      }
    } catch {
      return tryOsReverseGeocode(lat, lng, osReverseGeocode, platform);
    }
  }
  return tryOsReverseGeocode(lat, lng, osReverseGeocode, platform);
}

async function tryOsReverseGeocode(
  lat: number,
  lng: number,
  osReverseGeocode: (
    lat: number,
    lng: number,
  ) => Promise<readonly Location.LocationGeocodedAddress[]>,
  platform: string,
): Promise<ResolvedReverseAddress | null> {
  if (platform === 'web') {
    return null;
  }
  try {
    const items = await osReverseGeocode(lat, lng);
    return normalizeOsGeocodedAddress(lat, lng, items);
  } catch {
    return null;
  }
}
