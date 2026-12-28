import type { ReactNode } from 'react';
import { type AccessibilityState, View, type ViewStyle } from 'react-native';
import { cn } from '@/shared/lib';
import { useTheme } from '@/shared/theme';
import {
  extractFlexContainerStyle,
  extractInnerFlexGrowStyle,
  ReanimatedPressable,
  stripFlexOneClass,
  usePressableMotionStyle,
} from './pressable-motion';

export type CardTone =
  | 'default'
  | 'muted'
  | 'brand'
  | 'marigold'
  | 'hero'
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
  const motion = usePressableMotionStyle({
    disabled: false,
    pressScale: 0.985,
    hoverScale: 1.01,
    activeOpacity: 0.92,
  });

  const innerClassName = stripFlexOneClass(className);
  const innerFlexStyle = extractInnerFlexGrowStyle(className);

  return (
    <ReanimatedPressable
      testID={testID}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      accessibilityState={accessibilityState}
      onPress={onPress}
      onPressIn={motion.pressHandlers.onPressIn}
      onPressOut={motion.pressHandlers.onPressOut}
      onHoverIn={motion.pressHandlers.onHoverIn}
      onHoverOut={motion.pressHandlers.onHoverOut}
      style={[extractFlexContainerStyle(className), motion.animatedStyle]}
    >
      <View className={cn(innerClassName)} style={innerFlexStyle}>
        {children}
      </View>
    </ReanimatedPressable>
  );
}

function PressableCard({
  children,
  onPress,
  accessibilityLabel,
  accessibilityState,
  cardClassName,
  containerClassName,
  heroStyle,
  testID,
}: {
  readonly children: ReactNode;
  readonly onPress: () => void;
  readonly accessibilityLabel?: string;
  readonly accessibilityState?: AccessibilityState;
  readonly cardClassName: string;
  readonly containerClassName?: string;
  readonly heroStyle: ViewStyle;
  readonly testID?: string;
}) {
  const motion = usePressableMotionStyle({
    disabled: false,
    pressScale: 0.985,
    hoverScale: 1.01,
    activeOpacity: 0.92,
  });

  const innerCardClassName = stripFlexOneClass(cardClassName);
  const innerFlexStyle = extractInnerFlexGrowStyle(containerClassName);

  return (
    <ReanimatedPressable
      testID={testID}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      accessibilityState={accessibilityState}
      onPress={onPress}
      onPressIn={motion.pressHandlers.onPressIn}
      onPressOut={motion.pressHandlers.onPressOut}
      onHoverIn={motion.pressHandlers.onHoverIn}
      onHoverOut={motion.pressHandlers.onHoverOut}
      style={[extractFlexContainerStyle(containerClassName), motion.animatedStyle]}
    >
      <View className={innerCardClassName} style={[innerFlexStyle, heroStyle]}>
        {children}
      </View>
    </ReanimatedPressable>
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
  const { isDark, palette } = useTheme();

  const toneMap: Record<CardTone, { readonly bg: string; readonly border: string }> = {
    default: { bg: palette.surface, border: palette.border },
    muted: { bg: palette.surfaceMuted, border: palette.border },
    brand: { bg: palette.brandSoft, border: palette.brand },
    marigold: { bg: palette.marigoldSoft, border: palette.marigold },
    hero: { bg: palette.surface, border: isDark ? palette.borderStrong : palette.ink },
    elevated: { bg: palette.surfaceElevated, border: palette.borderStrong },
    success: { bg: palette.status.successBg, border: palette.status.successBorder },
    warning: { bg: palette.status.warningBg, border: palette.status.warningBorder },
    danger: { bg: palette.status.errorBg, border: palette.status.errorBorder },
  };

  const visual = toneMap[tone];
  const isHero = tone === 'hero';
  const cardClassName = cn('rounded-2xl border p-4', className);
  const heroStyle: ViewStyle = isHero
    ? {
        borderWidth: 1.5,
        borderBottomWidth: 4,
        borderRightWidth: 4,
        borderColor: visual.border,
        backgroundColor: visual.bg,
        shadowColor: isDark ? palette.borderStrong : palette.inkShadow,
        shadowOffset: { width: 3, height: 3 },
        shadowOpacity: isDark ? 0.35 : 0.9,
        shadowRadius: 0,
      }
    : { backgroundColor: visual.bg, borderColor: visual.border };

  if (onPress) {
    return (
      <PressableCard
        testID={testID}
        accessibilityLabel={accessibilityLabel}
        accessibilityState={accessibilityState}
        onPress={onPress}
        cardClassName={cardClassName}
        containerClassName={className}
        heroStyle={heroStyle}
      >
        {children}
      </PressableCard>
    );
  }

  return (
    <View
      testID={testID}
      accessibilityLabel={accessibilityLabel}
      accessibilityState={accessibilityState}
      className={cardClassName}
      style={heroStyle}
    >
      {children}
    </View>
  );
}
