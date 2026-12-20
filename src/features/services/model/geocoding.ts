import type { GeocodeResponse } from '@/shared/api';
import { ErrorCode } from '@/shared/domain';
import {
  createIdempotencyKey,
  getErrorMessage,
  hasErrorCode,
  isNetworkError,
  normalizeProblemDetail,
} from '@/shared/lib';

export const GEOCODING_MIN_QUERY_LENGTH = 3;
export const GEOCODING_DEBOUNCE_MS = 300;
export const GEOCODING_SUGGESTION_LIMIT = 5;

export type AppliedGeocodeAddress = {
  readonly customerAddressLine: string;
  readonly customerDistrict: string;
  readonly customerProvince: string;
  readonly latitude: number;
  readonly longitude: number;
};

export function shouldTriggerAutocomplete(rawInput: string): boolean {
  return rawInput.trim().length >= GEOCODING_MIN_QUERY_LENGTH;
}

export function createGeocodingSessionToken(): string {
  return createIdempotencyKey();
}

export function isGeocodingFallbackError(error: unknown): boolean {
  if (
    hasErrorCode(error, ErrorCode.GEOCODING_SERVICE_UNAVAILABLE) ||
    hasErrorCode(error, ErrorCode.GEOCODING_API_ERROR)
  ) {
    return true;
  }
  const status = normalizeProblemDetail(error).status;
  return status === 502 || status === 503;
}

export function mapGeocodingError(error: unknown): string {
  if (isNetworkError(error)) {
    return 'Không thể kết nối dịch vụ gợi ý địa chỉ. Bạn có thể nhập thủ công.';
  }
  if (hasErrorCode(error, ErrorCode.GEOCODING_SERVICE_UNAVAILABLE)) {
    return 'Dịch vụ gợi ý địa chỉ tạm thời chưa khả dụng. Vui lòng nhập địa chỉ thủ công.';
  }
  if (hasErrorCode(error, ErrorCode.GEOCODING_API_ERROR)) {
    return 'Không thể tra cứu gợi ý địa chỉ lúc này. Vui lòng nhập địa chỉ thủ công.';
  }
  if (hasErrorCode(error, ErrorCode.GEOCODING_NO_RESULT)) {
    return 'Không tìm thấy địa chỉ phù hợp. Vui lòng thử từ khóa khác hoặc nhập thủ công.';
  }
  return getErrorMessage(error) || 'Không thể tra cứu địa chỉ. Bạn có thể nhập thủ công.';
}

export function applyGeocodeToPickupFields(
  geocode: GeocodeResponse,
  fallbackAddress: string,
): AppliedGeocodeAddress {
  const streetLine = geocode.formattedAddress.trim() || fallbackAddress.trim();
  const district = geocode.district?.trim() || geocode.ward?.trim() || '';
  const province = geocode.province?.trim() || '';
  return {
    customerAddressLine: streetLine.slice(0, 255),
    customerDistrict: district.slice(0, 100),
    customerProvince: province.slice(0, 100),
    latitude: geocode.latitude,
    longitude: geocode.longitude,
  };
}
