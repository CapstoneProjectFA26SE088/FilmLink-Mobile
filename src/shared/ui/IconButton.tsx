import { Text as NativeText, Pressable, View } from 'react-native';
import { cn } from '@/shared/lib';
import { useTheme } from '@/shared/theme';
import { Icon, type IconName } from './Icon';

const sizeClass = {
  md: 'h-11 w-11',
  lg: 'h-12 w-12',
} as const;

export type IconButtonSize = keyof typeof sizeClass;

export type IconButtonProps = {
  readonly icon: IconName;
  readonly onPress: () => void;
  readonly testID: string;
  readonly accessibilityLabel: string;
  readonly size?: IconButtonSize;
  readonly active?: boolean;
  readonly expanded?: boolean;
  readonly badgeCount?: number;
  readonly className?: string;
};

export function IconButton({
  icon,
  onPress,
  testID,
  accessibilityLabel,
  size = 'md',
  active = false,
  expanded,
  badgeCount,
  className,
}: IconButtonProps) {
  const { palette, isDark } = useTheme();
  const accentColor = isDark ? palette.brand : palette.link;
  const hasBadge = typeof badgeCount === 'number' && badgeCount > 0;
  const badgeText = hasBadge ? (badgeCount > 99 ? '99+' : String(badgeCount)) : null;

  return (
    <Pressable
      testID={testID}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      accessibilityState={{
        ...(expanded !== undefined ? { expanded } : {}),
        ...(active ? { selected: true } : expanded !== undefined ? { selected: false } : {}),
      }}
      onPress={onPress}
      hitSlop={8}
      className={cn(
        'items-center justify-center rounded-full border active:opacity-80',
        sizeClass[size],
        className,
      )}
      style={{
        backgroundColor: active ? palette.brandSoft : palette.surface,
        borderColor: active ? accentColor : palette.border,
      }}
    >
      <Icon name={icon} size="sm" tone="default" color={active ? accentColor : null} />
      {badgeText ? (
        <View
          testID={`${testID}.badge`}
          pointerEvents="none"
          accessible={false}
          className="absolute top-0.5 right-0.5 h-5 min-w-5 items-center justify-center rounded-full px-1"
          style={{ backgroundColor: accentColor }}
        >
          <NativeText
            className="text-xs font-semibold"
            style={{ color: palette.brandForeground, includeFontPadding: false }}
          >
            {badgeText}
          </NativeText>
        </View>
      ) : null}
    </Pressable>
  );
}
