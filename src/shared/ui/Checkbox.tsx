import type { ReactNode } from 'react';
import { Pressable, View } from 'react-native';
import { cn } from '@/shared/lib';
import { useTheme } from '@/shared/theme';
import { Icon } from './Icon';
import { Text } from './Text';

export type CheckboxProps = {
  readonly checked: boolean;
  readonly onToggle: () => void;
  readonly children: ReactNode;
  readonly testID: string;
  readonly accessibilityLabel: string;
  readonly disabled?: boolean;
  readonly error?: string | null;
  readonly className?: string;
};

export function Checkbox({
  checked,
  onToggle,
  children,
  testID,
  accessibilityLabel,
  disabled = false,
  error,
  className,
}: CheckboxProps) {
  const { palette } = useTheme();
  const hasError = Boolean(error) && !checked;

  return (
    <View className={cn('gap-1.5', className)}>
      <Pressable
        testID={testID}
        accessibilityRole="checkbox"
        accessibilityState={disabled ? { checked, disabled: true } : { checked }}
        accessibilityLabel={accessibilityLabel}
        disabled={disabled || undefined}
        onPress={disabled ? undefined : onToggle}
        hitSlop={8}
        className={cn(
          'flex-row items-start gap-2.5 py-1',
          disabled ? 'opacity-50' : 'active:opacity-80',
        )}
      >
        <View
          accessibilityElementsHidden
          importantForAccessibility="no-hide-descendants"
          className="mt-0.5 h-5 w-5 items-center justify-center rounded-xs border"
          style={{
            backgroundColor: checked
              ? palette.brand
              : hasError
                ? palette.status.errorBg
                : palette.surface,
            borderColor: checked
              ? palette.brand
              : hasError
                ? palette.status.errorText
                : palette.borderStrong,
          }}
        >
          {checked ? <Icon name="checkmark" size="xs" tone="inverse" /> : null}
        </View>
        <View className="flex-1">{children}</View>
      </Pressable>
      {error ? (
        <Text testID={`${testID}.error`} variant="caption" tone="danger" accessibilityRole="alert">
          {error}
        </Text>
      ) : null}
    </View>
  );
}
