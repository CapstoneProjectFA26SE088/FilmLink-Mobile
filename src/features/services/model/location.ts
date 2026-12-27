import type { UserCoordinates } from '@/shared/lib';
import type { DirectoryFilterValues } from './directory-filters';

export function applyUserLocationToFilters(
  filters: DirectoryFilterValues,
  coords: UserCoordinates,
): DirectoryFilterValues {
  return {
    ...filters,
    lat: coords.latitude,
    lng: coords.longitude,
    radiusKm: filters.provinceCode ? null : (filters.radiusKm ?? null),
    sort: 'distance',
  };
}

export function clearUserLocationFromFilters(
  filters: DirectoryFilterValues,
): DirectoryFilterValues {
  return {
    ...filters,
    lat: null,
    lng: null,
    radiusKm: null,
    sort: filters.sort === 'distance' ? 'default' : filters.sort,
  };
}
