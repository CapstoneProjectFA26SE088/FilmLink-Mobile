export type LabMapCoordinate = {
  readonly latitude: number;
  readonly longitude: number;
};

export type LabMapMarker = {
  readonly id: number;
  readonly title: string;
  readonly subtitle?: string;
  readonly distanceLabel?: string | null;
  readonly latitude: number;
  readonly longitude: number;
  readonly selected?: boolean;
};

export type LabMapViewProps = {
  readonly testID?: string;
  readonly accessibilityLabel?: string;
  readonly center: LabMapCoordinate;
  readonly userLocation?: LabMapCoordinate | null;
  readonly markers: readonly LabMapMarker[];
  readonly selectedMarkerId?: number | null;
  readonly onSelectMarker?: (id: number) => void;
  readonly height?: number;
  readonly zoomDelta?: number;
};
