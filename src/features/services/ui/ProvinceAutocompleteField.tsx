import { useMemo, useState } from 'react';
import { Badge, Card, CardPressArea, HStack, Icon, Input, Text, VStack } from '@/shared/ui';
import {
  findVietnamProvinceByCode,
  searchVietnamProvinces,
  VIETNAM_PROVINCES_34,
  type VietnamProvince,
} from '../model/vietnam-provinces';

export type ProvinceAutocompleteFieldProps = {
  readonly selectedProvinceCode: string | null;
  readonly labCountsByProvince: ReadonlyMap<string, number>;
  readonly onSelectProvince: (provinceCode: string | null) => void;
};

const MAX_SUGGESTIONS = 6;

function buildDefaultSuggestions(
  labCountsByProvince: ReadonlyMap<string, number>,
): readonly VietnamProvince[] {
  return [...VIETNAM_PROVINCES_34]
    .map((province, index) => ({
      province,
      index,
      count: labCountsByProvince.get(province.code) ?? 0,
    }))
    .sort((a, b) => {
      if (a.count > 0 && b.count === 0) {
        return -1;
      }
      if (a.count === 0 && b.count > 0) {
        return 1;
      }
      if (a.count !== b.count) {
        return b.count - a.count;
      }
      return a.index - b.index;
    })
    .slice(0, MAX_SUGGESTIONS)
    .map((entry) => entry.province);
}

function ProvinceSuggestionRow({
  province,
  isSelected,
  labCount,
  onSelect,
}: {
  readonly province: VietnamProvince;
  readonly isSelected: boolean;
  readonly labCount: number;
  readonly onSelect: (provinceCode: string) => void;
}) {
  return (
    <CardPressArea
      testID={`services.province.option.${province.code}`}
      accessibilityLabel={`Chọn ${province.name}`}
      onPress={() => onSelect(province.code)}
      className="py-1.5"
    >
      <HStack justify="between" align="center" gap="xs">
        <VStack gap="none" className="min-w-0 flex-1">
          <Text variant="secondary" className={isSelected ? 'font-bold' : 'font-medium'}>
            {province.name}
          </Text>
          {province.mergedFrom.length > 0 ? (
            <Text variant="caption" tone="muted" numberOfLines={1}>
              {`Gồm: ${province.mergedFrom.join(', ')}`}
            </Text>
          ) : null}
        </VStack>
        <Badge
          label={labCount > 0 ? `${labCount} Lab` : 'Gợi ý gần nhất'}
          tone={labCount > 0 ? 'info' : 'neutral'}
          className="self-center"
        />
      </HStack>
    </CardPressArea>
  );
}

export function ProvinceAutocompleteField({
  selectedProvinceCode,
  labCountsByProvince,
  onSelectProvince,
}: ProvinceAutocompleteFieldProps) {
  const [query, setQuery] = useState('');
  const [isOpen, setIsOpen] = useState(false);

  const selectedProvince = findVietnamProvinceByCode(selectedProvinceCode);
  const trimmedQuery = query.trim();
  const showSuggestions = isOpen || trimmedQuery.length > 0;

  const suggestions = useMemo(() => {
    if (!trimmedQuery) {
      return buildDefaultSuggestions(labCountsByProvince);
    }
    return searchVietnamProvinces(trimmedQuery).slice(0, MAX_SUGGESTIONS);
  }, [labCountsByProvince, trimmedQuery]);

  const handleSelect = (provinceCode: string | null) => {
    onSelectProvince(provinceCode);
    setQuery('');
    setIsOpen(false);
  };

  return (
    <VStack gap="xs">
      <Text variant="secondary" className="font-semibold">
        Tỉnh / Thành phố (34 đơn vị)
      </Text>

      {selectedProvince ? (
        <Badge
          testID="services.province.clear"
          label={selectedProvince.name}
          tone="info"
          onPress={() => handleSelect(null)}
          accessibilityLabel={`Bỏ chọn ${selectedProvince.name}`}
          trailingIcon={<Icon name="close" size="xs" tone="info" />}
          className="py-1"
        />
      ) : null}

      <Input
        testID="services.province.input"
        value={query}
        onChangeText={(next) => {
          setQuery(next);
          setIsOpen(true);
        }}
        onFocus={() => setIsOpen(true)}
        placeholder={
          selectedProvince
            ? 'Đổi tỉnh/thành khác...'
            : 'Nhập tên tỉnh/thành (hỗ trợ tên cũ trước sáp nhập)...'
        }
        icon={<Icon name="location-outline" size="sm" tone="muted" />}
      />

      {showSuggestions ? (
        <Card testID="services.province.suggestions" tone="default" className="p-2">
          <VStack gap="xs">
            {!trimmedQuery && selectedProvinceCode !== null ? (
              <CardPressArea
                testID="services.province.option.ALL"
                accessibilityLabel="Chọn tất cả 34 tỉnh/thành"
                onPress={() => handleSelect(null)}
                className="py-1.5"
              >
                <Text variant="secondary" tone="brand" className="font-semibold">
                  Tất cả 34 tỉnh/thành
                </Text>
              </CardPressArea>
            ) : null}

            {suggestions.length === 0 ? (
              <Text variant="caption" tone="muted">
                Không tìm thấy tỉnh/thành khớp. Hãy thử tên mới hoặc tên cũ trước sáp nhập.
              </Text>
            ) : (
              suggestions.map((province) => (
                <ProvinceSuggestionRow
                  key={province.code}
                  province={province}
                  isSelected={province.code === selectedProvinceCode}
                  labCount={labCountsByProvince.get(province.code) ?? 0}
                  onSelect={(code) => handleSelect(code)}
                />
              ))
            )}
          </VStack>
        </Card>
      ) : null}
    </VStack>
  );
}
