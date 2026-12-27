import { useState } from 'react';
import type { CatalogItemResponse } from '@/shared/api';
import type { UserCoordinates } from '@/shared/lib';
import {
  Button,
  Card,
  FilterChipGroup,
  FilterTriggerButton,
  HStack,
  Icon,
  Input,
  QuickSortBar,
  Text,
  VStack,
} from '@/shared/ui';
import {
  countActiveDirectoryFilters,
  DEFAULT_DIRECTORY_FILTERS,
  type DirectoryFilterValues,
} from '../model/directory-filters';
import { clearUserLocationFromFilters } from '../model/location';
import { buildCatalogFilterOptions, CatalogFilterBar } from './CatalogFilterBar';
import { ProvinceAutocompleteField } from './ProvinceAutocompleteField';

export type DirectoryFilterPanelProps = {
  readonly search: string;
  readonly onChangeSearch: (value: string) => void;
  readonly appliedFilters: DirectoryFilterValues;
  readonly expanded: boolean;
  readonly serviceTypes: readonly CatalogItemResponse[];
  readonly processes: readonly CatalogItemResponse[];
  readonly formats: readonly CatalogItemResponse[];
  readonly labCountsByProvince: ReadonlyMap<string, number>;
  readonly locating: boolean;
  readonly onRequestCurrentLocation: (onResolved?: (coords: UserCoordinates) => void) => void;
  readonly onToggle: () => void;
  readonly onApply: (filters: DirectoryFilterValues) => void;
  readonly onQuickChangeSort: (sort: DirectoryFilterValues['sort']) => void;
  readonly onQuickChangeProcessId: (processId: number | 'ALL') => void;
};

const QUICK_SORT_OPTIONS: readonly {
  readonly value: DirectoryFilterValues['sort'];
  readonly label: string;
}[] = [
  { value: 'default', label: 'Mặc định' },
  { value: 'price', label: 'Giá thấp nhất' },
];

const DISTANCE_RADIUS_OPTIONS = [
  { value: '5', label: '5 km' },
  { value: '10', label: '10 km' },
  { value: '20', label: '20 km' },
  { value: '50', label: '50 km' },
] as const;

function buildFilterToggleLabel(expanded: boolean, activeCount: number): string {
  if (expanded) {
    return 'Đóng bộ lọc Phòng Lab';
  }
  if (activeCount > 0) {
    return `Mở bộ lọc Phòng Lab (${activeCount} đang áp dụng)`;
  }
  return 'Mở bộ lọc Phòng Lab';
}

function hasCoords(filters: DirectoryFilterValues): boolean {
  return typeof filters.lat === 'number' && typeof filters.lng === 'number';
}

function StagedFilterCard({
  appliedFilters,
  serviceTypes,
  processes,
  formats,
  labCountsByProvince,
  locating,
  onRequestCurrentLocation,
  onApply,
}: {
  readonly appliedFilters: DirectoryFilterValues;
  readonly serviceTypes: readonly CatalogItemResponse[];
  readonly processes: readonly CatalogItemResponse[];
  readonly formats: readonly CatalogItemResponse[];
  readonly labCountsByProvince: ReadonlyMap<string, number>;
  readonly locating: boolean;
  readonly onRequestCurrentLocation: (onResolved?: (coords: UserCoordinates) => void) => void;
  readonly onApply: (filters: DirectoryFilterValues) => void;
}) {
  const [stagedFilters, setStagedFilters] = useState<DirectoryFilterValues>(appliedFilters);
  const stagedCount = countActiveDirectoryFilters(stagedFilters);
  const hasStagedLocation = hasCoords(stagedFilters);
  const hasSelectedProvince = Boolean(stagedFilters.provinceCode);

  const handleUseLocation = () => {
    onRequestCurrentLocation((coords) => {
      setStagedFilters((prev) => ({
        ...prev,
        lat: coords.latitude,
        lng: coords.longitude,
        radiusKm: prev.provinceCode ? null : (prev.radiusKm ?? null),
        sort: 'distance',
      }));
    });
  };

  return (
    <Card testID="services.filter.panel" tone="muted">
      <VStack gap="md">
        <CatalogFilterBar
          testIDPrefix="services"
          serviceTypes={serviceTypes}
          processes={processes}
          formats={formats}
          selectedServiceTypeId={stagedFilters.serviceTypeId}
          selectedProcessId={stagedFilters.processId}
          selectedFormatId={stagedFilters.formatId}
          onChangeServiceTypeId={(serviceTypeId) =>
            setStagedFilters((prev) => ({ ...prev, serviceTypeId }))
          }
          onChangeProcessId={(processId) => setStagedFilters((prev) => ({ ...prev, processId }))}
          onChangeFormatId={(formatId) => setStagedFilters((prev) => ({ ...prev, formatId }))}
        />

        <ProvinceAutocompleteField
          selectedProvinceCode={stagedFilters.provinceCode ?? null}
          labCountsByProvince={labCountsByProvince}
          onSelectProvince={(provinceCode) =>
            setStagedFilters((prev) => ({
              ...prev,
              provinceCode,
              radiusKm: provinceCode ? null : prev.radiusKm,
            }))
          }
        />

        <VStack gap="xs">
          <Text variant="secondary" className="font-semibold">
            Vị trí hiện tại (GPS)
          </Text>
          <HStack gap="sm" align="center" className="flex-wrap">
            <Button
              testID="services.location.use-current"
              label={hasStagedLocation ? 'Cập nhật vị trí' : 'Lấy vị trí hiện tại'}
              size="sm"
              variant={hasStagedLocation ? 'secondary' : 'outline'}
              loading={locating}
              icon={<Icon name="locate-outline" size="xs" tone="brand" />}
              onPress={handleUseLocation}
            />
            {hasStagedLocation ? (
              <Button
                testID="services.location.clear"
                label="Xóa vị trí"
                size="sm"
                variant="ghost"
                onPress={() => setStagedFilters((prev) => clearUserLocationFromFilters(prev))}
              />
            ) : null}
          </HStack>

          {hasStagedLocation && hasSelectedProvince ? (
            <Text variant="caption" tone="muted">
              Đang lọc theo tỉnh/thành kết hợp GPS — khoảng cách được tính từ vị trí của bạn, không
              giới hạn bán kính.
            </Text>
          ) : null}
        </VStack>

        {hasStagedLocation && !hasSelectedProvince ? (
          <FilterChipGroup
            testIDPrefix="services.radius"
            label="Bán kính tìm kiếm"
            options={DISTANCE_RADIUS_OPTIONS}
            value={String(stagedFilters.radiusKm ?? 10)}
            onChange={(value) => setStagedFilters((prev) => ({ ...prev, radiusKm: Number(value) }))}
          />
        ) : null}

        <FilterChipGroup
          testIDPrefix="services.sort"
          label="Sắp xếp kết quả"
          options={
            hasStagedLocation
              ? [...QUICK_SORT_OPTIONS, { value: 'distance' as const, label: 'Gần nhất' }]
              : QUICK_SORT_OPTIONS
          }
          value={stagedFilters.sort}
          onChange={(value) =>
            setStagedFilters((prev) => ({
              ...prev,
              sort: value === 'price' ? 'price' : value === 'distance' ? 'distance' : 'default',
            }))
          }
        />

        <HStack gap="xs">
          <Button
            testID="services.filter.reset"
            label="Đặt lại"
            size="sm"
            variant="outline"
            disabled={stagedCount === 0}
            onPress={() => setStagedFilters(DEFAULT_DIRECTORY_FILTERS)}
          />
          <Button
            testID="services.filter.apply"
            label="Áp dụng"
            size="sm"
            variant="primary"
            className="flex-1"
            onPress={() => onApply(stagedFilters)}
          />
        </HStack>
      </VStack>
    </Card>
  );
}

export function DirectoryFilterPanel({
  search,
  onChangeSearch,
  appliedFilters,
  expanded,
  serviceTypes,
  processes,
  formats,
  labCountsByProvince,
  locating,
  onRequestCurrentLocation,
  onToggle,
  onApply,
  onQuickChangeSort,
  onQuickChangeProcessId,
}: DirectoryFilterPanelProps) {
  const activeCount = countActiveDirectoryFilters(appliedFilters);
  const quickProcessOptions = buildCatalogFilterOptions('Tất cả', processes);
  const quickSortOptions = hasCoords(appliedFilters)
    ? [...QUICK_SORT_OPTIONS, { value: 'distance' as const, label: 'Gần nhất' }]
    : QUICK_SORT_OPTIONS;

  return (
    <VStack gap="sm">
      <HStack gap="xs" align="center">
        <Input
          testID="services.search"
          value={search}
          onChangeText={onChangeSearch}
          placeholder="Tìm theo tên Phòng Lab, quận hoặc tỉnh thành..."
          icon={<Icon name="search-outline" size="sm" tone="muted" />}
          className="flex-1"
        />
        <FilterTriggerButton
          testID="services.filter.toggle"
          expanded={expanded}
          activeCount={activeCount}
          accessibilityLabel={buildFilterToggleLabel(expanded, activeCount)}
          onPress={onToggle}
        />
      </HStack>

      <QuickSortBar
        testIDPrefix="services.quick-sort"
        options={quickSortOptions}
        value={appliedFilters.sort}
        onChange={onQuickChangeSort}
      />

      {processes.length > 0 ? (
        <FilterChipGroup
          testIDPrefix="services.quick-process"
          options={quickProcessOptions}
          value={String(appliedFilters.processId)}
          onChange={(value) => onQuickChangeProcessId(value === 'ALL' ? 'ALL' : Number(value))}
          scrollable
        />
      ) : null}

      {expanded ? (
        <StagedFilterCard
          key="open"
          appliedFilters={appliedFilters}
          serviceTypes={serviceTypes}
          processes={processes}
          formats={formats}
          labCountsByProvince={labCountsByProvince}
          locating={locating}
          onRequestCurrentLocation={onRequestCurrentLocation}
          onApply={onApply}
        />
      ) : null}
    </VStack>
  );
}
