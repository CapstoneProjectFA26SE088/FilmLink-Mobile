import { type ReactNode, useState } from 'react';
import {
  type KeyboardTypeOptions,
  Pressable,
  TextInput,
  type TextStyle,
  View,
  type ViewStyle,
} from 'react-native';
import { cn } from '@/shared/lib';
import { useTheme } from '@/shared/theme';
import { Icon } from './Icon';
import { Text } from './Text';

export type InputProps = {
  readonly label?: string;
  readonly required?: boolean;
  readonly helperText?: string;
  readonly prefixLabel?: string;
  readonly value: string;
  readonly onChangeText: (text: string) => void;
  readonly onFocus?: () => void;
  readonly placeholder?: string;
  readonly error?: string | null;
  readonly disabled?: boolean;
  readonly secureTextEntry?: boolean;
  readonly multiline?: boolean;
  readonly icon?: ReactNode;
  readonly keyboardType?: KeyboardTypeOptions;
  readonly autoCapitalize?: 'none' | 'sentences' | 'words' | 'characters';
  readonly testID: string;
  readonly className?: string;
};

function buildTextInputStyle(color: string, multiline: boolean): TextStyle {
  return {
    color,
    fontSize: 14,
    lineHeight: multiline ? 20 : undefined,
    minHeight: multiline ? 80 : 46,
    paddingVertical: multiline ? 6 : 0,
    paddingHorizontal: 0,
    textAlignVertical: multiline ? 'top' : 'center',
    includeFontPadding: false,
  };
}

function buildContainerStyle(
  backgroundColor: string,
  borderColor: string,
  multiline: boolean,
): ViewStyle {
  return {
    backgroundColor,
    borderColor,
    minHeight: multiline ? 96 : 48,
  };
}

const INLINE_HELPER_MAX_LENGTH = 28;

function resolveInputHelpers(helperText?: string): {
  readonly inline?: string;
  readonly stacked?: string;
} {
  if (!helperText) {
    return {};
  }
  if (helperText.length <= INLINE_HELPER_MAX_LENGTH) {
    return { inline: helperText };
  }
  return { stacked: helperText };
}

function InputStackedHelper({
  helperText,
  testID,
}: {
  readonly helperText?: string;
  readonly testID: string;
}) {
  if (!helperText) {
    return null;
  }
  return (
    <Text
      testID={`${testID}.helper`}
      variant="caption"
      tone="secondary"
      className="font-normal tracking-normal"
    >
      {helperText}
    </Text>
  );
}

function InputLabelRow({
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

function InputPrefix({
  prefixLabel,
  borderColor,
}: {
  readonly prefixLabel?: string;
  readonly borderColor: string;
}) {
  if (!prefixLabel) {
    return null;
  }
  return (
    <View
      className="mr-2.5 flex-row items-center border-r pr-2.5"
      style={{ borderRightColor: borderColor }}
    >
      <Text variant="caption" tone="default">
        {prefixLabel}
      </Text>
    </View>
  );
}

function resolveInputVisuals(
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

function InputPasswordToggle({
  testID,
  showPassword,
  disabled,
  onToggle,
}: {
  readonly testID: string;
  readonly showPassword: boolean;
  readonly disabled: boolean;
  readonly onToggle: () => void;
}) {
  return (
    <Pressable
      testID={`${testID}.toggle-password`}
      accessibilityRole="button"
      accessibilityLabel={showPassword ? 'Ẩn mật khẩu' : 'Hiện mật khẩu'}
      disabled={disabled}
      onPress={() => {
        if (!disabled) {
          onToggle();
        }
      }}
      hitSlop={8}
      className="ml-1.5 min-h-9 min-w-9 items-center justify-center"
    >
      <Icon name={showPassword ? 'eye-off-outline' : 'eye-outline'} size="sm" tone="muted" />
    </Pressable>
  );
}

export function Input({
  label,
  required = false,
  helperText,
  prefixLabel,
  value,
  onChangeText,
  onFocus,
  placeholder,
  error,
  disabled = false,
  secureTextEntry = false,
  multiline = false,
  icon,
  keyboardType = 'default',
  autoCapitalize = 'sentences',
  testID,
  className,
}: InputProps) {
  const { palette } = useTheme();
  const [isFocused, setIsFocused] = useState(false);
  const [showPassword, setShowPassword] = useState(!secureTextEntry);

  const isPassword = secureTextEntry;
  const isHidden = isPassword && !showPassword;
  const { inline: inlineHelperText, stacked: stackedHelperText } = resolveInputHelpers(helperText);
  const visual = resolveInputVisuals(disabled, Boolean(error), isFocused, palette);

  return (
    <View className={cn('gap-2', className)}>
      <InputLabelRow
        label={label}
        required={required}
        helperText={inlineHelperText}
        testID={testID}
      />
      <View
        className={cn(
          'flex-row rounded border px-3',
          multiline ? 'min-h-24 items-start py-2' : 'min-h-12 items-center',
        )}
        style={buildContainerStyle(visual.bg, visual.border, multiline)}
      >
        {icon ? <View className="mr-2.5">{icon}</View> : null}
        <InputPrefix prefixLabel={prefixLabel} borderColor={palette.borderStrong} />
        <TextInput
          testID={testID}
          value={value}
          onChangeText={onChangeText}
          placeholder={placeholder}
          placeholderTextColor={palette.textMuted}
          editable={!disabled}
          secureTextEntry={isHidden}
          multiline={multiline}
          keyboardType={keyboardType}
          autoCapitalize={autoCapitalize}
          onFocus={() => {
            setIsFocused(true);
            onFocus?.();
          }}
          onBlur={() => setIsFocused(false)}
          className="flex-1 min-w-0 outline-none"
          style={buildTextInputStyle(visual.text, multiline)}
        />
        {isPassword ? (
          <InputPasswordToggle
            testID={testID}
            showPassword={showPassword}
            disabled={disabled}
            onToggle={() => setShowPassword((prev) => !prev)}
          />
        ) : null}
      </View>
      <InputStackedHelper helperText={stackedHelperText} testID={testID} />
      {error ? (
        <Text testID={`${testID}.error`} variant="caption" tone="danger" accessibilityRole="alert">
          {error}
        </Text>
      ) : null}
    </View>
  );
}
