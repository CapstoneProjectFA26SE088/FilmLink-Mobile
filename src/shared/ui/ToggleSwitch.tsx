import { Pressable, View } from 'react-native';
import { cn } from '@/shared/lib';
import { useTheme } from '@/shared/theme';
import { Text } from './Text';

export type ToggleSwitchProps = {
  readonly checked: boolean;
  readonly onToggle: () => void;
  readonly label: string;
  readonly description?: string;
  readonly testID: string;
  readonly accessibilityLabel: string;
  readonly disabled?: boolean;
  readonly className?: string;
};

export function ToggleSwitch({
  checked,
  onToggle,
  label,
  description,
  testID,
  accessibilityLabel,
  disabled = false,
  className,
}: ToggleSwitchProps) {
  const { palette } = useTheme();

  return (
    <Pressable
      testID={testID}
      accessibilityRole="switch"
      accessibilityState={{ checked, disabled }}
      accessibilityLabel={accessibilityLabel}
      disabled={disabled}
      onPress={onToggle}
      hitSlop={8}
      className={cn(
        'flex-row items-center justify-between gap-3 py-1.5',
        disabled ? 'opacity-50' : 'active:opacity-80',
        className,
      )}
    >
      <View className="flex-1 min-w-0">
        <Text variant="body">{label}</Text>
        {description ? (
          <Text variant="caption" tone="muted">
            {description}
          </Text>
        ) : null}
      </View>
      <View
        accessibilityElementsHidden
        importantForAccessibility="no-hide-descendants"
        className="h-7 w-12 justify-center rounded-full border p-0.5"
        style={{
          backgroundColor: checked ? palette.brand : palette.surfaceMuted,
          borderColor: checked ? palette.brand : palette.borderStrong,
          alignItems: checked ? 'flex-end' : 'flex-start',
        }}
      >
        <View
          className="h-5 w-5 rounded-full"
          style={{
            backgroundColor: checked ? palette.brandForeground : palette.surface,
          }}
        />
      </View>
    </Pressable>
  );
}
