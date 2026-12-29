import { useMemo, useState } from 'react';
import {
  FlatList,
  Modal,
  Pressable,
  TextInput,
  type TextStyle,
  View,
  type ViewStyle,
} from 'react-native';
import {
  buildPhoneCountryOptions,
  detectCountryFromPaste,
  filterPhoneCountryOptions,
  formatPhoneAsYouType,
  type PhoneCountryCode,
  type PhoneCountryOption,
  resolveCallingCode,
  validateInternationalPhone,
} from '@/shared/domain';
import { cn } from '@/shared/lib';
import { useTheme } from '@/shared/theme';
import { Icon } from './Icon';
import { Text } from './Text';

export type PhoneChangePayload = {
  readonly raw: string;
  readonly countryCode: PhoneCountryCode;
  readonly e164?: string;
};

export type PhoneInputProps = {
  readonly label?: string;
  readonly required?: boolean;
  readonly helperText?: string;
  readonly value: string;
  readonly countryCode: PhoneCountryCode;
  readonly onChange: (next: PhoneChangePayload) => void;
  readonly error?: string | null;
  readonly disabled?: boolean;
  readonly placeholder?: string;
  readonly testID: string;
  readonly className?: string;
};

function buildPhoneInputStyle(color: string): TextStyle {
  return {
    color,
    fontSize: 14,
    minHeight: 46,
    paddingVertical: 0,
    paddingHorizontal: 0,
    textAlignVertical: 'center',
    includeFontPadding: false,
  };
}

function buildPhoneContainerStyle(backgroundColor: string, borderColor: string): ViewStyle {
  return {
    backgroundColor,
    borderColor,
    minHeight: 48,
  };
}

function CountryPickerModal({
  visible,
  countryCode,
  options,
  searchQuery,
  onChangeSearch,
  onSelectCountry,
  onClose,
  testID,
}: {
  readonly visible: boolean;
  readonly countryCode: PhoneCountryCode;
  readonly options: readonly PhoneCountryOption[];
  readonly searchQuery: string;
  readonly onChangeSearch: (text: string) => void;
  readonly onSelectCountry: (code: PhoneCountryCode) => void;
  readonly onClose: () => void;
  readonly testID: string;
}) {
  const { palette } = useTheme();
  const filteredOptions = useMemo(
    () => filterPhoneCountryOptions(options, searchQuery),
    [options, searchQuery],
  );

  if (!visible) {
    return null;
  }

  return (
    <Modal
      visible
      transparent
      statusBarTranslucent
      navigationBarTranslucent
      animationType="slide"
      onRequestClose={onClose}
    >
      <View
        testID={`${testID}.modal`}
        className="flex-1 justify-end"
        style={{ backgroundColor: palette.surfaceHover }}
      >
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Đóng danh sách mã quốc gia"
          className="flex-1"
          onPress={onClose}
        />
        <View
          className="rounded-t-xl border-t p-4"
          style={{
            maxHeight: '75%',
            backgroundColor: palette.surface,
            borderColor: palette.borderStrong,
          }}
        >
          <View className="mb-3 flex-row items-center justify-between gap-2">
            <Text variant="heading" accessibilityRole="header">
              Chọn mã quốc gia
            </Text>
            <Pressable
              testID={`${testID}.modal.close`}
              accessibilityRole="button"
              accessibilityLabel="Đóng chọn mã quốc gia"
              onPress={onClose}
              hitSlop={8}
              className="p-1"
            >
              <Icon name="close" size="md" tone="secondary" />
            </Pressable>
          </View>

          <View
            className="mb-3 flex-row items-center gap-2 rounded border px-3"
            style={buildPhoneContainerStyle(palette.surfaceMuted, palette.border)}
          >
            <Icon name="search-outline" size="sm" tone="muted" />
            <TextInput
              testID={`${testID}.modal.search`}
              value={searchQuery}
              onChangeText={onChangeSearch}
              placeholder="Tìm tên quốc gia hoặc mã vùng (+84)"
              placeholderTextColor={palette.textMuted}
              autoCapitalize="none"
              className="flex-1 min-w-0"
              style={buildPhoneInputStyle(palette.textPrimary)}
            />
          </View>

          <FlatList
            data={filteredOptions}
            keyExtractor={(item) => item.code}
            keyboardShouldPersistTaps="handled"
            renderItem={({ item }) => {
              const selected = item.code === countryCode;
              return (
                <Pressable
                  testID={`${testID}.modal.item.${item.code}`}
                  accessibilityRole="button"
                  accessibilityLabel={`${item.name} (+${item.callingCode})`}
                  onPress={() => onSelectCountry(item.code)}
                  className="flex-row items-center justify-between rounded px-3 py-2.5"
                  style={{
                    backgroundColor: selected ? palette.brandSoft : palette.surface,
                  }}
                >
                  <View className="flex-row items-center gap-2">
                    <Text variant="secondary" tone="default" className="w-8 font-bold">
                      {item.code}
                    </Text>
                    <Text variant="secondary" tone="default" className="font-normal">
                      {item.name}
                    </Text>
                  </View>
                  <View className="flex-row items-center gap-2">
                    <Text variant="caption" tone="secondary" tabularNums>
                      {`+${item.callingCode}`}
                    </Text>
                    {selected ? <Icon name="checkmark" size="sm" tone="brand" /> : null}
                  </View>
                </Pressable>
              );
            }}
            ListEmptyComponent={
              <View className="py-6 items-center">
                <Text variant="secondary" tone="muted">
                  Không tìm thấy quốc gia phù hợp.
                </Text>
              </View>
            }
          />
        </View>
      </View>
    </Modal>
  );
}

function PhoneLabelRow({
  label,
  required,
  helperText,
  testID,
}: {
  readonly label?: string;
  readonly required?: boolean;
  readonly helperText?: string;
  readonly testID: string;
}) {
  if (!label && !helperText) {
    return null;
  }
  return (
    <View
      testID={`${testID}.label-row`}
      className="flex-row flex-wrap items-baseline justify-between gap-x-2 gap-y-0.5"
    >
      {label ? (
        <Text variant="caption" tone="default" className="min-w-0 shrink">
          {label}
          {required ? (
            <Text variant="caption" tone="brand">
              {' *'}
            </Text>
          ) : null}
        </Text>
      ) : (
        <View />
      )}
      {helperText ? (
        <Text
          testID={`${testID}.inline-helper`}
          variant="caption"
          tone="secondary"
          className="min-w-0 shrink font-normal tracking-normal"
        >
          {helperText}
        </Text>
      ) : null}
    </View>
  );
}

function resolvePhoneVisuals(
  disabled: boolean,
  hasError: boolean,
  isFocused: boolean,
  palette: ReturnType<typeof useTheme>['palette'],
): { readonly bg: string; readonly border: string; readonly text: string } {
  if (disabled) {
    return { bg: palette.surfaceMuted, border: palette.border, text: palette.textMuted };
  }
  return {
    bg: palette.surface,
    border: hasError ? palette.status.errorText : isFocused ? palette.brand : palette.border,
    text: palette.textPrimary,
  };
}

export function PhoneInput({
  label,
  required = false,
  helperText,
  value,
  countryCode,
  onChange,
  error,
  disabled = false,
  placeholder,
  testID,
  className,
}: PhoneInputProps) {
  const { palette } = useTheme();
  const [isFocused, setIsFocused] = useState(false);
  const [modalOpen, setModalOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');

  const options = useMemo(() => buildPhoneCountryOptions(), []);
  const callingCode = resolveCallingCode(countryCode);
  const formattedValue = formatPhoneAsYouType(value, countryCode);
  const visual = resolvePhoneVisuals(disabled, Boolean(error), isFocused, palette);

  const handleTextChange = (text: string) => {
    const resolvedCountry = detectCountryFromPaste(text, countryCode);
    const validation = validateInternationalPhone(text, resolvedCountry, false);
    onChange({
      raw: text,
      countryCode: resolvedCountry,
      e164: validation.valid ? validation.e164 : undefined,
    });
  };

  const handleSelectCountry = (nextCode: PhoneCountryCode) => {
    const validation = validateInternationalPhone(value, nextCode, false);
    setModalOpen(false);
    setSearchQuery('');
    onChange({
      raw: value,
      countryCode: nextCode,
      e164: validation.valid ? validation.e164 : undefined,
    });
  };

  return (
    <View className={cn('gap-2', className)}>
      <PhoneLabelRow label={label} required={required} helperText={helperText} testID={testID} />

      <View
        className="min-h-12 flex-row items-center rounded border px-3"
        style={buildPhoneContainerStyle(visual.bg, visual.border)}
      >
        <Pressable
          testID={`${testID}.country-trigger`}
          accessibilityRole="button"
          accessibilityLabel={`Mã vùng ${countryCode} +${callingCode}`}
          disabled={disabled}
          onPress={() => {
            if (!disabled) {
              setModalOpen(true);
            }
          }}
          hitSlop={6}
          className="mr-2.5 min-h-10 flex-row items-center gap-1 border-r pr-2.5"
          style={{ borderRightColor: palette.borderStrong }}
        >
          <Text variant="caption" tone={disabled ? 'muted' : 'default'} tabularNums>
            {`${countryCode} +${callingCode}`}
          </Text>
          <Icon name="chevron-down" size="xs" tone="muted" />
        </Pressable>

        <TextInput
          testID={testID}
          value={formattedValue}
          editable={!disabled}
          onChangeText={handleTextChange}
          placeholder={placeholder ?? '0908 123 456'}
          placeholderTextColor={palette.textMuted}
          keyboardType="phone-pad"
          textContentType="telephoneNumber"
          autoComplete="tel"
          onFocus={() => setIsFocused(true)}
          onBlur={() => setIsFocused(false)}
          className="flex-1 min-w-0"
          style={buildPhoneInputStyle(visual.text)}
        />
      </View>

      {error ? (
        <Text testID={`${testID}.error`} variant="caption" tone="danger" accessibilityRole="alert">
          {error}
        </Text>
      ) : null}

      <CountryPickerModal
        visible={modalOpen}
        countryCode={countryCode}
        options={options}
        searchQuery={searchQuery}
        onChangeSearch={setSearchQuery}
        onSelectCountry={handleSelectCountry}
        onClose={() => {
          setModalOpen(false);
          setSearchQuery('');
        }}
        testID={testID}
      />
    </View>
  );
}
