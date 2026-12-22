import { useState } from 'react';
import type { PublicFilmLabResponse, PublicFilmLabSummaryResponse } from '@/shared/api';
import {
  buildGoogleMapsDirectionsUrl,
  formatDistanceKm,
  formatVnd,
  openSafeExternalUrl,
} from '@/shared/lib';
import { Alert, Badge, Button, Card, HStack, Icon, LabMapView, Text, VStack } from '@/shared/ui';
import { buildLabMapMarkers, resolveMapCenter } from '../model/location';

export type DirectoryMapSectionProps = {
  readonly labs: readonly PublicFilmLabSummaryResponse[];
  readonly detailsById: ReadonlyMap<number, PublicFilmLabResponse>;
  readonly isLoadingDetails: boolean;
  readonly userCoords: { readonly lat: number; readonly lng: number } | null;
  readonly locating: boolean;
  readonly onRequestLocation: () => void;
  readonly onInspectLab: (labId: number) => void;
};

function resolveMapHeaderText(markerCount: number, isLoadingDetails: boolean): string {
  if (markerCount > 0) {
    return `Đang hiển thị ${markerCount} Phòng Lab trên bản đồ`;
  }
  if (isLoadingDetails) {
    return 'Đang tải tọa độ các Phòng Lab...';
  }
  return 'Chưa có Phòng Lab nào có tọa độ trên bản đồ';
}

function SelectedMapLabCard({
  lab,
  detail,
  onInspect,
}: {
  readonly lab: PublicFilmLabSummaryResponse;
  readonly detail: PublicFilmLabResponse;
  readonly onInspect: (labId: number) => void;
}) {
  const distanceLabel = formatDistanceKm(lab.distanceKm);
  const hasDirectionsCoords =
    typeof detail.latitude === 'number' && typeof detail.longitude === 'number';

  return (
    <Card testID="services.map.selected-card" tone="default" className="p-3">
      <VStack gap="xs">
        <HStack justify="between" align="start" gap="xs">
          <VStack gap="none" className="min-w-0 flex-1">
            <Text variant="heading" numberOfLines={2}>
              {lab.labName}
            </Text>
            <Text variant="caption" tone="muted" numberOfLines={2}>
              {detail.addressLine}, {detail.district}, {detail.province}
            </Text>
          </VStack>
          {distanceLabel ? (
            <Badge testID="services.map.selected-distance" label={distanceLabel} tone="info" />
          ) : null}
        </HStack>
        <Text variant="secondary" tone="brand" className="font-bold">
          {`Từ ${formatVnd(lab.minPriceVnd)}`}
        </Text>
        <HStack gap="xs">
          <Button
            testID="services.map.selected-inspect"
            label="Xem chi tiết"
            size="sm"
            variant="primary"
            className="flex-1"
            onPress={() => onInspect(lab.id)}
          />
          {hasDirectionsCoords ? (
            <Button
              testID="services.map.selected-directions"
              label="Chỉ đường"
              size="sm"
              variant="outline"
              icon={<Icon name="navigate-outline" size="xs" tone="brand" />}
              onPress={() =>
                void openSafeExternalUrl(
                  buildGoogleMapsDirectionsUrl({
                    lat: detail.latitude as number,
                    lng: detail.longitude as number,
                    destination: true,
                  }),
                )
              }
            />
          ) : null}
        </HStack>
      </VStack>
    </Card>
  );
}

export function DirectoryMapSection({
  labs,
  detailsById,
  isLoadingDetails,
  userCoords,
  locating,
  onRequestLocation,
  onInspectLab,
}: DirectoryMapSectionProps) {
  const [selectedLabId, setSelectedLabId] = useState<number | null>(null);
  const markers = buildLabMapMarkers(labs, detailsById, selectedLabId);
  const activeLabId = selectedLabId ?? markers[0]?.id ?? null;
  const activeLab = labs.find((lab) => lab.id === activeLabId) ?? null;
  const activeDetail = activeLabId !== null ? (detailsById.get(activeLabId) ?? null) : null;
  const missingCoordsCount = labs.length - markers.length;
  const userMapCoord = userCoords ? { latitude: userCoords.lat, longitude: userCoords.lng } : null;
  const center = resolveMapCenter(userMapCoord, markers);

  return (
    <VStack gap="sm" testID="services.map.section">
      <HStack justify="between" align="center" gap="xs">
        <Text variant="secondary" tone="muted" className="flex-1">
          {resolveMapHeaderText(markers.length, isLoadingDetails)}
        </Text>
        <Button
          testID="services.map.locate"
          label={userCoords ? 'Cập nhật vị trí' : 'Vị trí của tôi'}
          size="sm"
          variant="outline"
          loading={locating}
          icon={<Icon name="locate-outline" size="xs" tone="brand" />}
          onPress={onRequestLocation}
        />
      </HStack>

      <LabMapView
        testID="services.map.view"
        center={center}
        userLocation={userMapCoord}
        markers={markers}
        selectedMarkerId={activeLabId}
        onSelectMarker={setSelectedLabId}
        height={280}
      />

      {!isLoadingDetails && missingCoordsCount > 0 && labs.length > 0 ? (
        <Alert
          testID="services.map.missing-coords"
          tone="info"
          message={`Có ${missingCoordsCount} Phòng Lab chưa cập nhật tọa độ nên không hiển thị trên bản đồ. Chuyển về Danh sách để xem đầy đủ.`}
        />
      ) : null}

      {activeLab && activeDetail ? (
        <SelectedMapLabCard lab={activeLab} detail={activeDetail} onInspect={onInspectLab} />
      ) : null}
    </VStack>
  );
}
