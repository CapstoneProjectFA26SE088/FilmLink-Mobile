import type { CatalogItemResponse } from '@/shared/api';
import { FilterChipGroup, VStack } from '@/shared/ui';

export function buildCatalogFilterOptions(
  allLabel: string,
  items: readonly CatalogItemResponse[],
): readonly { readonly value: string; readonly label: string }[] {
  return [
    { value: 'ALL', label: allLabel },
    ...items.map((item) => ({ value: String(item.id), label: item.displayName })),
  ];
}

export function findCatalogDisplayLabel(
  items: readonly CatalogItemResponse[],
  selectedId: number | 'ALL',
  allLabel: string,
): string {
  if (selectedId === 'ALL') {
    return allLabel;
  }
  return items.find((item) => item.id === selectedId)?.displayName ?? `#${selectedId}`;
}

export function CatalogFilterBar({
  testIDPrefix,
  serviceTypes,
  processes,
  formats,
  selectedServiceTypeId,
  selectedProcessId,
  selectedFormatId,
  onChangeServiceTypeId,
  onChangeProcessId,
  onChangeFormatId,
}: {
  readonly testIDPrefix: string;
  readonly serviceTypes: readonly CatalogItemResponse[];
  readonly processes: readonly CatalogItemResponse[];
  readonly formats: readonly CatalogItemResponse[];
  readonly selectedServiceTypeId: number | 'ALL';
  readonly selectedProcessId: number | 'ALL';
  readonly selectedFormatId: number | 'ALL';
  readonly onChangeServiceTypeId: (value: number | 'ALL') => void;
  readonly onChangeProcessId: (value: number | 'ALL') => void;
  readonly onChangeFormatId: (value: number | 'ALL') => void;
}) {
  return (
    <VStack gap="md">
      <FilterChipGroup
        testIDPrefix={`${testIDPrefix}.service-type`}
        label="Loại dịch vụ (Service Type)"
        options={buildCatalogFilterOptions('Tất cả dịch vụ', serviceTypes)}
        value={String(selectedServiceTypeId)}
        onChange={(value) => onChangeServiceTypeId(value === 'ALL' ? 'ALL' : Number(value))}
        scrollable
      />

      <FilterChipGroup
        testIDPrefix={`${testIDPrefix}.process`}
        label="Hóa chất tráng (Process)"
        options={buildCatalogFilterOptions('Tất cả quy trình', processes)}
        value={String(selectedProcessId)}
        onChange={(value) => onChangeProcessId(value === 'ALL' ? 'ALL' : Number(value))}
        scrollable
      />

      <FilterChipGroup
        testIDPrefix={`${testIDPrefix}.format`}
        label="Khổ phim (Film Format)"
        options={buildCatalogFilterOptions('Mọi khổ phim', formats)}
        value={String(selectedFormatId)}
        onChange={(value) => onChangeFormatId(value === 'ALL' ? 'ALL' : Number(value))}
        scrollable
      />
    </VStack>
  );
}
