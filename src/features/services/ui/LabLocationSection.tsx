import type { PublicFilmLabResponse } from '@/shared/api';
import { buildGoogleMapsDirectionsUrl, formatDistanceKm, openSafeExternalUrl } from '@/shared/lib';
import { Badge, Button, HStack, Icon, LabMapView, Text, VStack } from '@/shared/ui';

export function LabLocationSection({
  labDetail,
  distanceKm,
}: {
  readonly labDetail: PublicFilmLabResponse;
  readonly distanceKm: number | null;
}) {
  const hasCoords =
    typeof labDetail.latitude === 'number' &&
    Number.isFinite(labDetail.latitude) &&
    typeof labDetail.longitude === 'number' &&
    Number.isFinite(labDetail.longitude);
  if (!hasCoords) {
    return null;
  }
  const lat = labDetail.latitude as number;
  const lng = labDetail.longitude as number;
  const distanceLabel = formatDistanceKm(distanceKm);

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
        ) : null}
      </HStack>
      <LabMapView
        testID="services.lab-detail.map"
        center={{ latitude: lat, longitude: lng }}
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
        height={180}
        zoomDelta={0.01}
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
