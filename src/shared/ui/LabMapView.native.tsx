import { useRef } from 'react';
import { View } from 'react-native';
import MapView, { Callout, Marker, PROVIDER_GOOGLE } from 'react-native-maps';
import { useTheme } from '@/shared/theme';
import type { LabMapViewProps } from './LabMapView.types';
import { VStack } from './Stack';
import { Text } from './Text';

const DEFAULT_DELTA = 0.04;
const DEFAULT_MAP_HEIGHT = 240;

export function LabMapView({
  testID = 'lab.map.view',
  accessibilityLabel = 'Bản đồ Phòng Lab Google Maps',
  center,
  userLocation = null,
  markers,
  selectedMarkerId = null,
  onSelectMarker,
  height = DEFAULT_MAP_HEIGHT,
  zoomDelta = DEFAULT_DELTA,
}: LabMapViewProps) {
  const { palette } = useTheme();
  const mapRef = useRef<MapView | null>(null);

  const handleMapReady = () => {
    if (!mapRef.current || markers.length === 0) {
      return;
    }
    const coords = [
      ...markers.map((marker) => ({ latitude: marker.latitude, longitude: marker.longitude })),
      ...(userLocation ? [userLocation] : []),
    ];
    if (coords.length > 1) {
      mapRef.current.fitToCoordinates(coords, {
        edgePadding: { top: 48, right: 48, bottom: 48, left: 48 },
        animated: false,
      });
    }
  };

  return (
    <View
      testID={testID}
      accessibilityLabel={accessibilityLabel}
      className="overflow-hidden rounded-xl border"
      style={{ borderColor: palette.border, backgroundColor: palette.surfaceMuted, height }}
    >
      <MapView
        ref={mapRef}
        provider={PROVIDER_GOOGLE}
        style={{ width: '100%', height: '100%' }}
        initialRegion={{
          latitude: center.latitude,
          longitude: center.longitude,
          latitudeDelta: zoomDelta,
          longitudeDelta: zoomDelta,
        }}
        region={
          markers.length <= 1
            ? {
                latitude: center.latitude,
                longitude: center.longitude,
                latitudeDelta: zoomDelta,
                longitudeDelta: zoomDelta,
              }
            : undefined
        }
        showsUserLocation={userLocation !== null}
        showsMyLocationButton={false}
        onMapReady={handleMapReady}
      >
        {markers.map((marker) => {
          const isSelected = marker.selected === true || marker.id === selectedMarkerId;
          return (
            <Marker
              key={marker.id}
              coordinate={{ latitude: marker.latitude, longitude: marker.longitude }}
              pinColor={isSelected ? palette.brand : palette.marigold}
              onPress={() => onSelectMarker?.(marker.id)}
            >
              <Callout tooltip={false}>
                <VStack gap="none" className="max-w-xs p-1">
                  <Text variant="secondary" className="font-semibold" numberOfLines={1}>
                    {marker.title}
                  </Text>
                  {marker.subtitle ? (
                    <Text variant="caption" tone="muted" numberOfLines={1}>
                      {marker.subtitle}
                    </Text>
                  ) : null}
                  {marker.distanceLabel ? (
                    <Text variant="caption" tone="brand">
                      {marker.distanceLabel}
                    </Text>
                  ) : null}
                </VStack>
              </Callout>
            </Marker>
          );
        })}
      </MapView>
    </View>
  );
}
