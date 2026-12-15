import type { ReactNode } from 'react';
import { ActivityIndicator, Text as NativeText, type ViewStyle } from 'react-native';
import { cn } from '@/shared/lib';
import { type ThemePalette, useTheme } from '@/shared/theme';
import {
  AnimatedPressable,
  buildInteractiveMotionStyle,
  useInteractivePressState,
} from './pressable-motion';

const sizeClass = {
  sm: 'min-h-10 h-10 px-3.5 py-2 rounded-xl',
  md: 'min-h-12 h-12 px-4 py-2.5 rounded-xl',
  lg: 'min-h-14 h-14 px-5 py-3 rounded-xl',
} as const;

const labelSizeClass = {
  sm: 'text-xs font-semibold',
  md: 'text-sm font-semibold',
  lg: 'text-base font-semibold',
} as const;

export type ButtonVariant = 'primary' | 'secondary' | 'outline' | 'danger' | 'ghost' | 'link';
export type ButtonSize = keyof typeof sizeClass;

export type ButtonProps = {
  readonly label: string;
  readonly onPress: () => void;
  readonly testID: string;
  readonly variant?: ButtonVariant;
  readonly size?: ButtonSize;
  readonly icon?: ReactNode;
  readonly trailingIcon?: ReactNode;
  readonly elevated?: boolean;
  readonly underline?: boolean;
  readonly disabled?: boolean;
  readonly loading?: boolean;
  readonly className?: string;
};

type ButtonVisual = { readonly bg: string; readonly border: string; readonly text: string };

function resolveButtonVisual(
  variant: ButtonVariant,
  palette: ThemePalette,
  isInteractiveHighlight: boolean,
): ButtonVisual {
  const paletteMap: Record<ButtonVariant, ButtonVisual> = {
    primary: {
      bg: palette.brand,
      border: palette.brand,
      text: palette.brandForeground,
    },
    secondary: {
      bg: palette.brandSoft,
      border: isInteractiveHighlight ? palette.brand : palette.brandSoft,
      text: palette.brand,
    },
    outline: {
      bg: isInteractiveHighlight ? palette.surfaceMuted : palette.surface,
      border: isInteractiveHighlight ? palette.brand : palette.borderStrong,
      text: palette.textPrimary,
    },
    danger: {
      bg: palette.status.errorBg,
      border: palette.status.errorText,
      text: palette.status.errorText,
    },
    ghost: {
      bg: isInteractiveHighlight ? palette.brandSoft : 'transparent',
      border: 'transparent',
      text: palette.brand,
    },
    link: {
      bg: 'transparent',
      border: 'transparent',
      text: palette.link,
    },
  };
  return paletteMap[variant];
}

function resolveMotionNumber(
  isPressed: boolean,
  isHovered: boolean,
  values: readonly [number, number, number],
): number {
  if (isPressed) {
    return values[0];
  }
  return isHovered ? values[1] : values[2];
}

function buildShadowMetrics(
  brandShadowColor: string,
  elevated: boolean,
  isHovered: boolean,
  isPressed: boolean,
): ViewStyle {
  if (elevated) {
    return {
      minHeight: 50,
      shadowColor: brandShadowColor,
      shadowOffset: { width: 0, height: isPressed ? 2 : 4 },
      shadowOpacity: resolveMotionNumber(isPressed, isHovered, [0.2, 0.34, 0.28]),
      shadowRadius: isHovered ? 10 : 8,
      elevation: isPressed ? 2 : 4,
    };
  }
  return {
    shadowColor: brandShadowColor,
    shadowOffset: { width: 0, height: isPressed ? 1 : 2 },
    shadowOpacity: resolveMotionNumber(isPressed, isHovered, [0.12, 0.26, 0.18]),
    shadowRadius: isHovered ? 7 : 5,
    elevation: isPressed ? 1 : 2,
  };
}

function buildButtonStyle({
  visual,
  variant,
  elevated,
  isHovered,
  isPressed,
  brandShadowColor,
}: {
  readonly visual: ButtonVisual;
  readonly variant: ButtonVariant;
  readonly elevated: boolean;
  readonly isHovered: boolean;
  readonly isPressed: boolean;
  readonly brandShadowColor: string;
}): ViewStyle {
  const base: ViewStyle = { backgroundColor: visual.bg, borderColor: visual.border };
  if (!elevated && variant !== 'primary') {
    return base;
  }
  return {
    ...base,
    ...buildShadowMetrics(brandShadowColor, elevated, isHovered, isPressed),
  };
}

export function Button({
  label,
  onPress,
  testID,
  variant = 'primary',
  size = 'md',
  icon,
  trailingIcon,
  elevated = false,
  underline = false,
  disabled = false,
  loading = false,
  className,
}: ButtonProps) {
  const { palette } = useTheme();
  const isDisabled = disabled || loading;
  const motion = useInteractivePressState(isDisabled);
  const visual = resolveButtonVisual(
    variant,
    palette,
    !isDisabled && (motion.isHovered || motion.isPressed),
  );
  const baseStyle = buildButtonStyle({
    visual,
    variant,
    elevated,
    isHovered: motion.isHovered,
    isPressed: motion.isPressed,
    brandShadowColor: palette.brand,
  });
  const motionStyle = buildInteractiveMotionStyle({
    isPressed: motion.isPressed,
    isHovered: motion.isHovered,
    disabled: isDisabled,
    reducedMotion: motion.reducedMotion,
    pressScale: 0.97,
    hoverScale: 1.015,
    activeOpacity: 0.88,
  });

  return (
    <AnimatedPressable
      testID={testID}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled: isDisabled, busy: loading }}
      disabled={isDisabled}
      onPress={onPress}
      onPressIn={motion.pressHandlers.onPressIn}
      onPressOut={motion.pressHandlers.onPressOut}
      onHoverIn={motion.pressHandlers.onHoverIn}
      onHoverOut={motion.pressHandlers.onHoverOut}
      hitSlop={8}
      pressRetentionOffset={12}
      className={cn(
        'flex-row items-center justify-center gap-2 border',
        sizeClass[size],
        isDisabled && 'opacity-50',
        className,
      )}
      style={[baseStyle, motionStyle]}
    >
      {loading ? <ActivityIndicator size="small" color={visual.text} /> : null}
      {!loading && icon ? icon : null}
      <NativeText
        className={cn(labelSizeClass[size], underline && 'underline')}
        style={{ color: visual.text }}
      >
        {label}
      </NativeText>
      {!loading && trailingIcon ? trailingIcon : null}
    </AnimatedPressable>
  );
}
