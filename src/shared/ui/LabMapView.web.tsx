import { View } from 'react-native';
import { buildGoogleMapsDirectionsUrl, openSafeExternalUrl } from '@/shared/lib';
import { useTheme } from '@/shared/theme';
import { Button } from './Button';
import { Card } from './Card';
import { Icon } from './Icon';
import type { LabMapViewProps } from './LabMapView.types';
import { HStack, VStack } from './Stack';
import { Text } from './Text';

export function LabMapView({
  testID = 'lab.map.view',
  accessibilityLabel = 'Bản đồ Phòng Lab',
  center,
  userLocation = null,
  markers,
  selectedMarkerId = null,
  onSelectMarker,
}: LabMapViewProps) {
  const { palette } = useTheme();
  const focusMarker = markers.find((marker) => marker.id === selectedMarkerId) ?? markers[0];
  const mapTarget = focusMarker ?? {
    latitude: center.latitude,
    longitude: center.longitude,
  };

  return (
    <Card testID={testID} accessibilityLabel={accessibilityLabel} tone="muted" className="p-3">
      <VStack gap="sm">
        <HStack gap="xs" align="center">
          <View
            className="h-8 w-8 items-center justify-center rounded-full"
            style={{ backgroundColor: palette.surface }}
          >
            <Icon name="map-outline" size="sm" tone="brand" />
          </View>
          <VStack gap="none" className="flex-1 min-w-0">
            <Text variant="secondary" className="font-semibold">
              Bản đồ Google Maps (bản di động)
            </Text>
            <Text variant="caption" tone="muted" numberOfLines={1}>
              {userLocation
                ? `Vị trí hiện tại: ${userLocation.latitude.toFixed(4)}, ${userLocation.longitude.toFixed(4)}`
                : `Tâm bản đồ: ${center.latitude.toFixed(4)}, ${center.longitude.toFixed(4)}`}
            </Text>
          </VStack>
        </HStack>

        {markers.length > 0 ? (
          <VStack gap="xs">
            {markers.map((marker) => {
              const isSelected = marker.selected === true || marker.id === selectedMarkerId;
              const label = marker.distanceLabel
                ? `${marker.title} · ${marker.distanceLabel}`
                : marker.title;
              return (
                <Button
                  key={marker.id}
                  testID={`${testID}.marker.${marker.id}`}
                  label={label}
                  size="sm"
                  variant={isSelected ? 'primary' : 'outline'}
                  onPress={() => onSelectMarker?.(marker.id)}
                />
              );
            })}
          </VStack>
        ) : null}

        <Button
          testID={`${testID}.open-external`}
          label="Mở trên Google Maps"
          size="sm"
          variant="secondary"
          icon={<Icon name="open-outline" size="xs" tone="brand" />}
          onPress={() =>
            void openSafeExternalUrl(
              buildGoogleMapsDirectionsUrl({
                lat: mapTarget.latitude,
                lng: mapTarget.longitude,
                destination: Boolean(focusMarker),
              }),
            )
          }
        />
      </VStack>
    </Card>
  );
}
