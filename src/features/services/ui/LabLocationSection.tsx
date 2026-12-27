import type { PublicFilmLabResponse } from '@/shared/api';
import {
  buildGoogleMapsDirectionsUrl,
  buildGoogleMapsSearchUrl,
  calculateDistanceKm,
  formatDistanceKm,
  openSafeExternalUrl,
  type UserCoordinates,
} from '@/shared/lib';
import { Alert, Badge, Button, HStack, Icon, LabMapView, Text, VStack } from '@/shared/ui';

export function LabLocationSection({
  labDetail,
  distanceKm,
  userCoords = null,
  locating = false,
  onRequestCurrentLocation,
}: {
  readonly labDetail: PublicFilmLabResponse;
  readonly distanceKm: number | null;
  readonly userCoords?: UserCoordinates | null;
  readonly locating?: boolean;
  readonly onRequestCurrentLocation?: () => void;
}) {
  const hasCoords =
    typeof labDetail.latitude === 'number' &&
    Number.isFinite(labDetail.latitude) &&
    typeof labDetail.longitude === 'number' &&
    Number.isFinite(labDetail.longitude);

  if (!hasCoords) {
    const query = `${labDetail.labName}, ${labDetail.addressLine}, ${labDetail.district}, ${labDetail.province}`;
    return (
      <VStack gap="xs" testID="services.lab-detail.map-section">
        <Text variant="heading">Vị trí Phòng Lab</Text>
        <Alert
          testID="services.lab-detail.map-missing"
          tone="info"
          message="Phòng Lab này chưa cập nhật tọa độ bản đồ. Bạn vẫn có thể tìm địa chỉ trên Google Maps."
        />
        <Button
          testID="services.lab-detail.directions"
          label="Tìm địa chỉ trên Google Maps"
          size="sm"
          variant="outline"
          icon={<Icon name="navigate-outline" size="xs" tone="brand" />}
          onPress={() => void openSafeExternalUrl(buildGoogleMapsSearchUrl(query))}
        />
      </VStack>
    );
  }

  const lat = labDetail.latitude as number;
  const lng = labDetail.longitude as number;
  const resolvedDistanceKm =
    userCoords !== null
      ? (distanceKm ?? calculateDistanceKm(userCoords, { latitude: lat, longitude: lng }))
      : null;
  const distanceLabel = formatDistanceKm(resolvedDistanceKm);

  return (
    <VStack gap="xs" testID="services.lab-detail.map-section">
      <HStack justify="between" align="center" gap="xs">
        <Text variant="heading">Vị trí Phòng Lab</Text>
        {distanceLabel ? (
          <Badge
            testID="services.lab-detail.distance"
            label={`Cách bạn ${distanceLabel}`}
            tone="info"
          />
        ) : onRequestCurrentLocation ? (
          <Button
            testID="services.lab-detail.locate"
            label="Định vị của tôi"
            size="sm"
            variant="outline"
            loading={locating}
            icon={<Icon name="locate-outline" size="xs" tone="brand" />}
            onPress={onRequestCurrentLocation}
          />
        ) : null}
      </HStack>
      <LabMapView
        testID="services.lab-detail.map"
        center={{ latitude: lat, longitude: lng }}
        userLocation={userCoords}
        markers={[
          {
            id: labDetail.id,
            title: labDetail.labName,
            subtitle: `${labDetail.addressLine}, ${labDetail.district}`,
            distanceLabel,
            latitude: lat,
            longitude: lng,
            selected: true,
          },
        ]}
        selectedMarkerId={labDetail.id}
        height={220}
        zoomDelta={0.015}
      />
      <Button
        testID="services.lab-detail.directions"
        label="Mở chỉ đường Google Maps"
        size="sm"
        variant="outline"
        icon={<Icon name="navigate-outline" size="xs" tone="brand" />}
        onPress={() =>
          void openSafeExternalUrl(buildGoogleMapsDirectionsUrl({ lat, lng, destination: true }))
        }
      />
    </VStack>
  );
}
