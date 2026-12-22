import type { PublicFilmLabResponse, PublicFilmLabSummaryResponse } from '@/shared/api';
import { formatDistanceKm, type UserCoordinates } from '@/shared/lib';
import type { LabMapCoordinate, LabMapMarker } from '@/shared/ui';
import type { DirectoryFilterValues } from './directory-filters';

export const DEFAULT_MAP_CENTER: LabMapCoordinate = {
  latitude: 10.7769,
  longitude: 106.7009,
};

export function applyUserLocationToFilters(
  filters: DirectoryFilterValues,
  coords: UserCoordinates,
): DirectoryFilterValues {
  return {
    ...filters,
    lat: coords.latitude,
    lng: coords.longitude,
    radiusKm: null,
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

export function buildLabMapMarkers(
  labs: readonly PublicFilmLabSummaryResponse[],
  detailsById: ReadonlyMap<number, PublicFilmLabResponse>,
  selectedLabId: number | null,
): readonly LabMapMarker[] {
  const markers: LabMapMarker[] = [];
  for (const lab of labs) {
    const detail = detailsById.get(lab.id);
    if (
      !detail ||
      typeof detail.latitude !== 'number' ||
      !Number.isFinite(detail.latitude) ||
      typeof detail.longitude !== 'number' ||
      !Number.isFinite(detail.longitude)
    ) {
      continue;
    }
    markers.push({
      id: lab.id,
      title: lab.labName,
      subtitle: `${lab.district}, ${lab.province}`,
      distanceLabel: formatDistanceKm(lab.distanceKm),
      latitude: detail.latitude,
      longitude: detail.longitude,
      selected: lab.id === selectedLabId,
    });
  }
  return markers;
}

export function resolveMapCenter(
  userCoords: LabMapCoordinate | null,
  markers: readonly LabMapMarker[],
): LabMapCoordinate {
  if (userCoords) {
    return userCoords;
  }
  const first = markers[0];
  if (first) {
    return { latitude: first.latitude, longitude: first.longitude };
  }
  return DEFAULT_MAP_CENTER;
}
