import { useState } from 'react';
import { Keyboard } from 'react-native';
import type { ConditionGrade, ConsignmentItemType } from '@/shared/domain';
import {
  Button,
  Card,
  FilterChipGroup,
  FilterTriggerButton,
  HStack,
  Icon,
  Input,
  QuickSortBar,
  VStack,
} from '@/shared/ui';
import {
  CONSIGNMENT_CATALOG_TYPE_FILTERS,
  CONSIGNMENT_GRADE_FILTERS,
  CONSIGNMENT_PRICE_RANGE_FILTERS,
  CONSIGNMENT_SORT_OPTIONS,
  type ConsignmentSortOption,
  countActiveMarketplaceFilters,
  DEFAULT_MARKETPLACE_FILTERS,
  type MarketplaceFilterValues,
} from '../model/marketplace';

export type MarketplaceFilterPanelProps = {
  readonly searchKeyword: string;
  readonly onChangeSearch: (value: string) => void;
  readonly appliedFilters: MarketplaceFilterValues;
  readonly expanded: boolean;
  readonly labFilterOptions: readonly { readonly value: string; readonly label: string }[];
  readonly onToggle: () => void;
  readonly onApply: (filters: MarketplaceFilterValues) => void;
  readonly onQuickChangeSort: (sort: ConsignmentSortOption) => void;
  readonly onQuickChangeItemType: (itemType: ConsignmentItemType | 'ALL') => void;
};

function buildFilterToggleLabel(expanded: boolean, activeCount: number): string {
  if (expanded) {
    return 'Đóng bộ lọc Chợ ký gửi';
  }
  if (activeCount > 0) {
    return `Mở bộ lọc Chợ ký gửi (${activeCount} đang áp dụng)`;
  }
  return 'Mở bộ lọc Chợ ký gửi';
}

function StagedMarketplaceFilterCard({
  appliedFilters,
  labFilterOptions,
  onApply,
}: {
  readonly appliedFilters: MarketplaceFilterValues;
  readonly labFilterOptions: readonly { readonly value: string; readonly label: string }[];
  readonly onApply: (filters: MarketplaceFilterValues) => void;
}) {
  const [stagedFilters, setStagedFilters] = useState<MarketplaceFilterValues>(appliedFilters);
  const stagedCount = countActiveMarketplaceFilters(stagedFilters);

  return (
    <Card testID="marketplace.filter.panel" tone="muted">
      <VStack gap="md">
        <FilterChipGroup
          testIDPrefix="marketplace.grade"
          label="Phân hạng kiểm định Lab"
          options={CONSIGNMENT_GRADE_FILTERS}
          value={stagedFilters.grade}
          onChange={(grade: ConditionGrade | 'ALL') =>
            setStagedFilters((prev) => ({ ...prev, grade }))
          }
          scrollable
        />

        <FilterChipGroup
          testIDPrefix="marketplace.price"
          label="Khoảng giá"
          options={CONSIGNMENT_PRICE_RANGE_FILTERS}
          value={stagedFilters.priceRange}
          onChange={(priceRange) => setStagedFilters((prev) => ({ ...prev, priceRange }))}
          scrollable
        />

        {labFilterOptions.length > 1 ? (
          <FilterChipGroup
            testIDPrefix="marketplace.lab"
            label="Film Lab kiểm định"
            options={labFilterOptions}
            value={stagedFilters.labId}
            onChange={(labId) => setStagedFilters((prev) => ({ ...prev, labId }))}
            scrollable
          />
        ) : null}

        <HStack gap="xs">
          <Button
            testID="marketplace.filter.reset"
            label="Đặt lại"
            size="sm"
            variant="outline"
            disabled={stagedCount === 0}
            onPress={() => setStagedFilters(DEFAULT_MARKETPLACE_FILTERS)}
          />
          <Button
            testID="marketplace.filter.apply"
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

export function MarketplaceFilterPanel({
  searchKeyword,
  onChangeSearch,
  appliedFilters,
  expanded,
  labFilterOptions,
  onToggle,
  onApply,
  onQuickChangeSort,
  onQuickChangeItemType,
}: MarketplaceFilterPanelProps) {
  const activeCount = countActiveMarketplaceFilters(appliedFilters);

  const handleToggle = () => {
    if (!expanded) {
      Keyboard.dismiss();
    }
    onToggle();
  };

  return (
    <VStack gap="sm">
      <HStack gap="xs" align="center">
        <Input
          testID="marketplace.search"
          placeholder="Tìm theo tên máy, ống kính hoặc Film Lab..."
          value={searchKeyword}
          onChangeText={onChangeSearch}
          icon={<Icon name="search-outline" size="sm" tone="muted" />}
          className="flex-1"
        />
        <FilterTriggerButton
          testID="marketplace.filter.toggle"
          expanded={expanded}
          activeCount={activeCount}
          accessibilityLabel={buildFilterToggleLabel(expanded, activeCount)}
          onPress={handleToggle}
        />
      </HStack>

      <QuickSortBar
        testIDPrefix="marketplace.sort"
        options={CONSIGNMENT_SORT_OPTIONS}
        value={appliedFilters.sort}
        onChange={onQuickChangeSort}
      />

      <FilterChipGroup
        testIDPrefix="marketplace.type"
        options={CONSIGNMENT_CATALOG_TYPE_FILTERS}
        value={appliedFilters.itemType}
        onChange={onQuickChangeItemType}
        scrollable
      />

      {expanded ? (
        <StagedMarketplaceFilterCard
          key="open"
          appliedFilters={appliedFilters}
          labFilterOptions={labFilterOptions}
          onApply={onApply}
        />
      ) : null}
    </VStack>
  );
}
