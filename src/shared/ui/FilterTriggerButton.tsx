import { Text as NativeText, View } from 'react-native';
import { cn } from '@/shared/lib';
import { useTheme } from '@/shared/theme';
import { Icon } from './Icon';
import {
  AnimatedPressable,
  buildInteractiveMotionStyle,
  useInteractivePressState,
} from './pressable-motion';

export type FilterTriggerButtonProps = {
  readonly testID: string;
  readonly expanded: boolean;
  readonly activeCount: number;
  readonly accessibilityLabel: string;
  readonly onPress: () => void;
  readonly label?: string;
  readonly className?: string;
};

function resolveTriggerColors(
  palette: ReturnType<typeof useTheme>['palette'],
  active: boolean,
  hoveredOrPressed: boolean,
  accentColor: string,
) {
  if (active) {
    return { backgroundColor: palette.brandSoft, borderColor: accentColor };
  }
  return {
    backgroundColor: hoveredOrPressed ? palette.surfaceMuted : palette.surface,
    borderColor: hoveredOrPressed ? palette.borderStrong : palette.border,
  };
}

export function FilterTriggerButton({
  testID,
  expanded,
  activeCount,
  accessibilityLabel,
  onPress,
  label = 'Lọc',
  className,
}: FilterTriggerButtonProps) {
  const { palette, isDark } = useTheme();
  const motion = useInteractivePressState(false);
  const hasActive = activeCount > 0;
  const active = expanded || hasActive;
  const accentColor = isDark ? palette.brand : palette.link;
  const badgeText = hasActive ? (activeCount > 99 ? '99+' : String(activeCount)) : null;
  const colors = resolveTriggerColors(
    palette,
    active,
    motion.isHovered || motion.isPressed,
    accentColor,
  );
  const motionStyle = buildInteractiveMotionStyle({
    isPressed: motion.isPressed,
    isHovered: motion.isHovered,
    disabled: false,
    reducedMotion: motion.reducedMotion,
    pressScale: 0.95,
    hoverScale: 1.03,
    activeOpacity: 0.86,
  });

  return (
    <AnimatedPressable
      testID={testID}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      accessibilityState={{ expanded, selected: active }}
      onPress={onPress}
      onPressIn={motion.pressHandlers.onPressIn}
      onPressOut={motion.pressHandlers.onPressOut}
      onHoverIn={motion.pressHandlers.onHoverIn}
      onHoverOut={motion.pressHandlers.onHoverOut}
      hitSlop={8}
      pressRetentionOffset={12}
      className={cn(
        'h-12 flex-row items-center justify-center gap-1.5 rounded-xl border px-3',
        className,
      )}
      style={[colors, motionStyle]}
    >
      <Icon
        name="funnel-outline"
        size="sm"
        tone="default"
        color={active ? accentColor : palette.textSecondary}
      />
      <NativeText
        className="text-xs font-semibold"
        style={{ color: active ? accentColor : palette.textPrimary, includeFontPadding: false }}
      >
        {label}
      </NativeText>
      {badgeText ? (
        <View
          testID={`${testID}.badge`}
          pointerEvents="none"
          accessible={false}
          className="h-5 min-w-5 items-center justify-center rounded-full px-1"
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
