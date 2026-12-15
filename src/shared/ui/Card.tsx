import type { ReactNode } from 'react';
import { type AccessibilityState, View } from 'react-native';
import { cn } from '@/shared/lib';
import { useTheme } from '@/shared/theme';
import {
  AnimatedPressable,
  buildInteractiveMotionStyle,
  useInteractivePressState,
} from './pressable-motion';

export type CardTone =
  | 'default'
  | 'muted'
  | 'brand'
  | 'elevated'
  | 'success'
  | 'warning'
  | 'danger';

export type CardProps = {
  readonly children: ReactNode;
  readonly tone?: CardTone;
  readonly onPress?: () => void;
  readonly accessibilityLabel?: string;
  readonly accessibilityState?: AccessibilityState;
  readonly className?: string;
  readonly testID?: string;
};

export type CardPressAreaProps = {
  readonly children: ReactNode;
  readonly onPress: () => void;
  readonly accessibilityLabel?: string;
  readonly accessibilityState?: AccessibilityState;
  readonly className?: string;
  readonly testID?: string;
};

export function CardPressArea({
  children,
  onPress,
  accessibilityLabel,
  accessibilityState,
  className,
  testID,
}: CardPressAreaProps) {
  const motion = useInteractivePressState(false);
  const motionStyle = buildInteractiveMotionStyle({
    isPressed: motion.isPressed,
    isHovered: motion.isHovered,
    disabled: false,
    reducedMotion: motion.reducedMotion,
    pressScale: 0.985,
    hoverScale: 1.01,
    activeOpacity: 0.92,
  });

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
      className={cn(className)}
      style={motionStyle}
    >
      {children}
    </AnimatedPressable>
  );
}

export function Card({
  children,
  tone = 'default',
  onPress,
  accessibilityLabel,
  accessibilityState,
  className,
  testID,
}: CardProps) {
  const { palette } = useTheme();
  const motion = useInteractivePressState(!onPress);

  const toneMap: Record<CardTone, { readonly bg: string; readonly border: string }> = {
    default: { bg: palette.surface, border: palette.border },
    muted: { bg: palette.surfaceMuted, border: palette.border },
    brand: { bg: palette.brandSoft, border: palette.brand },
    elevated: { bg: palette.surfaceElevated, border: palette.borderStrong },
    success: { bg: palette.status.successBg, border: palette.status.successText },
    warning: { bg: palette.status.warningBg, border: palette.status.warningText },
    danger: { bg: palette.status.errorBg, border: palette.status.errorText },
  };

  const visual = toneMap[tone];
  const cardClassName = cn('rounded-2xl border p-4', className);

  if (onPress) {
    const motionStyle = buildInteractiveMotionStyle({
      isPressed: motion.isPressed,
      isHovered: motion.isHovered,
      disabled: false,
      reducedMotion: motion.reducedMotion,
      pressScale: 0.985,
      hoverScale: 1.01,
      activeOpacity: 0.92,
    });
    const borderColor = motion.isHovered || motion.isPressed ? palette.borderStrong : visual.border;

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
        className={cardClassName}
        style={[{ backgroundColor: visual.bg, borderColor }, motionStyle]}
      >
        {children}
      </AnimatedPressable>
    );
  }

  return (
    <View
      testID={testID}
      accessibilityLabel={accessibilityLabel}
      accessibilityState={accessibilityState}
      className={cardClassName}
      style={{ backgroundColor: visual.bg, borderColor: visual.border }}
    >
      {children}
    </View>
  );
}
