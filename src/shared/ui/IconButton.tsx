import { Text as NativeText, View } from 'react-native';
import { cn } from '@/shared/lib';
import { useTheme } from '@/shared/theme';
import { Icon, type IconName } from './Icon';
import {
  AnimatedPressable,
  buildInteractiveMotionStyle,
  useInteractivePressState,
} from './pressable-motion';

const sizeClass = {
  md: 'h-11 w-11',
  lg: 'h-12 w-12',
} as const;

const sizePixels = {
  md: 44,
  lg: 48,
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

function resolveIconButtonColors(
  palette: ReturnType<typeof useTheme>['palette'],
  active: boolean,
  highlighted: boolean,
  accentColor: string,
) {
  if (active) {
    return { backgroundColor: palette.brandSoft, borderColor: accentColor };
  }
  return {
    backgroundColor: highlighted ? palette.surfaceMuted : palette.surface,
    borderColor: highlighted ? palette.borderStrong : palette.border,
  };
}

function resolveBadgeText(badgeCount: number | undefined): string | null {
  if (typeof badgeCount !== 'number' || badgeCount <= 0) {
    return null;
  }
  return badgeCount > 99 ? '99+' : String(badgeCount);
}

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
  const motion = useInteractivePressState(false);
  const accentColor = isDark ? palette.brand : palette.link;
  const badgeText = resolveBadgeText(badgeCount);
  const colors = resolveIconButtonColors(
    palette,
    active,
    motion.isHovered || motion.isPressed,
    accentColor,
  );
  const accessibilityState = {
    ...(expanded !== undefined ? { expanded } : {}),
    ...(active ? { selected: true } : expanded !== undefined ? { selected: false } : {}),
  };
  const motionStyle = buildInteractiveMotionStyle({
    isPressed: motion.isPressed,
    isHovered: motion.isHovered,
    disabled: false,
    reducedMotion: motion.reducedMotion,
    pressScale: 0.94,
    hoverScale: 1.05,
    activeOpacity: 0.85,
  });

  const dimension = sizePixels[size];

  return (
    <AnimatedPressable
      testID={testID}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      accessibilityState={accessibilityState}
      onPress={onPress}
      onPressIn={motion.pressHandlers.onPressIn}
      onPressOut={motion.pressHandlers.onPressOut}
      onHoverIn={motion.pressHandlers.onHoverIn}
      onHoverOut={motion.pressHandlers.onHoverOut}
      hitSlop={8}
      pressRetentionOffset={12}
      className={cn('items-center justify-center rounded-full border', sizeClass[size], className)}
      style={[{ width: dimension, height: dimension }, colors, motionStyle]}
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
    </AnimatedPressable>
  );
}
