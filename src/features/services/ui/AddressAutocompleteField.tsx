import { useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { View } from 'react-native';
import { type AddressSuggestionResponse, filmLinkApi, filmLinkQueryKeys } from '@/shared/api';
import { useDebouncedValue } from '@/shared/hooks';
import { useTheme } from '@/shared/theme';
import { Alert, Button, Card, CardPressArea, HStack, Icon, Input, Text, VStack } from '@/shared/ui';
import {
  type AppliedGeocodeAddress,
  applyGeocodeToPickupFields,
  createGeocodingSessionToken,
  GEOCODING_DEBOUNCE_MS,
  GEOCODING_SUGGESTION_LIMIT,
  isGeocodingFallbackError,
  mapGeocodingError,
  shouldTriggerAutocomplete,
} from '../model/geocoding';

export type AddressAutocompleteFieldProps = {
  readonly testIDPrefix: string;
  readonly label?: string;
  readonly placeholder?: string;
  readonly value?: string;
  readonly biasCoords?: { readonly lat: number; readonly lng: number } | null;
  readonly onSelectAddress: (address: AppliedGeocodeAddress) => void;
  readonly onChangeText?: (text: string) => void;
};

function SuggestionItemRow({
  testID,
  suggestion,
  busy,
  onSelect,
}: {
  readonly testID: string;
  readonly suggestion: AddressSuggestionResponse;
  readonly busy: boolean;
  readonly onSelect: () => void;
}) {
  const { palette } = useTheme();
  return (
    <View
      className={busy ? 'rounded-lg border opacity-50' : 'rounded-lg border'}
      style={{ borderColor: palette.border, backgroundColor: palette.surface }}
    >
      <CardPressArea
        testID={testID}
        accessibilityLabel={`Chọn địa chỉ ${suggestion.description}`}
        onPress={() => {
          if (!busy) {
            onSelect();
          }
        }}
        className="px-3 py-2"
      >
        <VStack gap="none">
          <Text variant="secondary" numberOfLines={1}>
            {suggestion.mainText}
          </Text>
          {suggestion.secondaryText ? (
            <Text variant="caption" tone="muted" numberOfLines={1}>
              {suggestion.secondaryText}
            </Text>
          ) : null}
        </VStack>
      </CardPressArea>
    </View>
  );
}

function AutocompleteFeedbackSection({
  testIDPrefix,
  showFallback,
  fallbackError,
  detailError,
  queryError,
  canQuery,
  isFetching,
  isQueryError,
  onRetry,
}: {
  readonly testIDPrefix: string;
  readonly showFallback: boolean;
  readonly fallbackError: boolean;
  readonly detailError: string | null;
  readonly queryError: unknown;
  readonly canQuery: boolean;
  readonly isFetching: boolean;
  readonly isQueryError: boolean;
  readonly onRetry: () => void;
}) {
  if (showFallback) {
    return (
      <VStack gap="xs">
        <Alert
          testID={`${testIDPrefix}.fallback`}
          tone="warning"
          message={
            fallbackError
              ? mapGeocodingError(queryError)
              : 'Dịch vụ gợi ý địa chỉ tạm gián đoạn. Bạn có thể dùng vị trí hiện tại hoặc nhập địa chỉ thủ công bên dưới.'
          }
        />
        <Button
          testID={`${testIDPrefix}.retry`}
          label="Thử gợi ý lại"
          size="sm"
          variant="ghost"
          onPress={onRetry}
        />
      </VStack>
    );
  }
  return (
    <>
      {detailError ? (
        <Alert testID={`${testIDPrefix}.error`} tone="warning" message={detailError} />
      ) : null}
      {canQuery && isFetching ? (
        <Text testID={`${testIDPrefix}.loading`} variant="caption" tone="muted">
          Đang tìm gợi ý địa chỉ...
        </Text>
      ) : null}
      {canQuery && isQueryError ? (
        <Alert
          testID={`${testIDPrefix}.error`}
          tone="warning"
          message={mapGeocodingError(queryError)}
        />
      ) : null}
    </>
  );
}

function SuggestionsCard({
  testIDPrefix,
  suggestions,
  busy,
  onDismiss,
  onSelect,
}: {
  readonly testIDPrefix: string;
  readonly suggestions: readonly AddressSuggestionResponse[];
  readonly busy: boolean;
  readonly onDismiss: () => void;
  readonly onSelect: (suggestion: AddressSuggestionResponse) => void;
}) {
  if (suggestions.length === 0) {
    return null;
  }
  return (
    <Card testID={`${testIDPrefix}.suggestions`} tone="muted" className="p-2">
      <VStack gap="xs">
        <HStack justify="between" align="center">
          <Text variant="caption" tone="muted">
            Chọn một gợi ý địa chỉ
          </Text>
          <Button
            testID={`${testIDPrefix}.dismiss`}
            label="Đóng"
            size="sm"
            variant="ghost"
            onPress={onDismiss}
          />
        </HStack>
        {suggestions.map((suggestion, index) => (
          <SuggestionItemRow
            key={suggestion.placeId}
            testID={`${testIDPrefix}.suggestion.${index}`}
            suggestion={suggestion}
            busy={busy}
            onSelect={() => onSelect(suggestion)}
          />
        ))}
      </VStack>
    </Card>
  );
}

export function AddressAutocompleteField({
  testIDPrefix,
  label = 'Tìm địa chỉ tự động',
  placeholder = 'Nhập tối thiểu 3 ký tự (vd: 42 Nguyễn Huệ)',
  value,
  biasCoords = null,
  onSelectAddress,
  onChangeText,
}: AddressAutocompleteFieldProps) {
  const [internalQuery, setInternalQuery] = useState('');
  const [sessionToken, setSessionToken] = useState(() => createGeocodingSessionToken());
  const [dismissed, setDismissed] = useState(false);
  const [detailError, setDetailError] = useState<string | null>(null);
  const [selectingPlaceId, setSelectingPlaceId] = useState<string | null>(null);
  const [manualFallback, setManualFallback] = useState(false);

  const queryText = value ?? internalQuery;
  const debouncedQuery = useDebouncedValue(queryText, GEOCODING_DEBOUNCE_MS);
  const canQuery = !manualFallback && !dismissed && shouldTriggerAutocomplete(debouncedQuery);

  const queryParams = {
    input: debouncedQuery.trim(),
    sessionToken,
    limit: GEOCODING_SUGGESTION_LIMIT,
    ...(biasCoords ? { lat: biasCoords.lat, lng: biasCoords.lng } : {}),
  };

  const suggestionsQuery = useQuery({
    queryKey: filmLinkQueryKeys.delivery.autocomplete(queryParams),
    queryFn: () => filmLinkApi.autocompleteAddress(queryParams),
    enabled: canQuery,
    retry: false,
    staleTime: 60_000,
  });

  const isFallbackError =
    suggestionsQuery.isError && isGeocodingFallbackError(suggestionsQuery.error);
  const showFallbackNotice = manualFallback || isFallbackError;

  const handleChange = (nextText: string) => {
    setDismissed(false);
    setDetailError(null);
    if (value === undefined) {
      setInternalQuery(nextText);
    }
    onChangeText?.(nextText);
  };

  const handleSelect = async (suggestion: AddressSuggestionResponse) => {
    setSelectingPlaceId(suggestion.placeId);
    setDetailError(null);
    try {
      const detail = await filmLinkApi.fetchPlaceDetail({
        placeId: suggestion.placeId,
        sessionToken,
      });
      const applied = applyGeocodeToPickupFields(detail, suggestion.description);
      if (value === undefined) {
        setInternalQuery(applied.customerAddressLine);
      }
      setDismissed(true);
      setSessionToken(createGeocodingSessionToken());
      onSelectAddress(applied);
    } catch (error) {
      if (isGeocodingFallbackError(error)) {
        setManualFallback(true);
      }
      setDetailError(mapGeocodingError(error));
    } finally {
      setSelectingPlaceId(null);
    }
  };

  return (
    <VStack gap="xs">
      <Input
        testID={`${testIDPrefix}.input`}
        label={label}
        value={queryText}
        onChangeText={handleChange}
        placeholder={placeholder}
        icon={<Icon name="location-outline" size="sm" tone="muted" />}
      />
      <AutocompleteFeedbackSection
        testIDPrefix={testIDPrefix}
        showFallback={showFallbackNotice}
        fallbackError={isFallbackError}
        detailError={detailError}
        queryError={suggestionsQuery.error}
        canQuery={canQuery}
        isFetching={suggestionsQuery.isFetching}
        isQueryError={suggestionsQuery.isError}
        onRetry={() => {
          setManualFallback(false);
          setDetailError(null);
          void suggestionsQuery.refetch();
        }}
      />
      {canQuery && !showFallbackNotice ? (
        <SuggestionsCard
          testIDPrefix={testIDPrefix}
          suggestions={suggestionsQuery.data ?? []}
          busy={selectingPlaceId !== null}
          onDismiss={() => setDismissed(true)}
          onSelect={(suggestion) => void handleSelect(suggestion)}
        />
      ) : null}
    </VStack>
  );
}
