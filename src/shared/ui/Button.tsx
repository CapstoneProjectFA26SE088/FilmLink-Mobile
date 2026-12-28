import type { ReactNode } from 'react';
import { ActivityIndicator, Text as NativeText, Platform, type ViewStyle } from 'react-native';
import { cn, triggerLightHaptic } from '@/shared/lib';
import { FONT_FAMILIES, type ThemePalette, useTheme } from '@/shared/theme';
import {
  AnimatedPressable,
  buildInteractiveMotionStyle,
  useInteractivePressState,
} from './pressable-motion';

const sizeClass = {
  sm: 'min-h-10 px-3.5 py-2 rounded-xl',
  md: 'min-h-12 px-4 py-2.5 rounded-xl',
  lg: 'min-h-14 px-5 py-3 rounded-xl',
} as const;

const labelSizeClass = {
  sm: 'text-xs',
  md: 'text-sm',
  lg: 'text-base',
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
  isDark: boolean,
  isInteractiveHighlight: boolean,
): ButtonVisual {
  const paletteMap: Record<ButtonVariant, ButtonVisual> = {
    primary: {
      bg: isInteractiveHighlight ? palette.brandHover : palette.brand,
      border: isDark ? palette.borderStrong : palette.ink,
      text: palette.brandForeground,
    },
    secondary: {
      bg: isInteractiveHighlight ? palette.surfaceHover : palette.brandSoft,
      border: isInteractiveHighlight ? palette.brand : palette.border,
      text: palette.brand,
    },
    outline: {
      bg: isInteractiveHighlight ? palette.surfaceMuted : palette.surface,
      border: isInteractiveHighlight ? palette.ink : palette.borderStrong,
      text: palette.textPrimary,
    },
    danger: {
      bg: palette.status.errorBg,
      border: palette.status.errorBorder,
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

function buildAnalogElevationStyle({
  palette,
  isDark,
  elevated,
  isPressed,
  isDisabled,
}: {
  readonly palette: ThemePalette;
  readonly isDark: boolean;
  readonly elevated: boolean;
  readonly isPressed: boolean;
  readonly isDisabled: boolean;
}): ViewStyle {
  if (isDisabled) {
    return {};
  }
  const thickness = isPressed ? 1 : elevated ? 3 : 2;
  if (isDark) {
    return {
      borderColor: palette.borderStrong,
      borderBottomWidth: thickness,
      borderRightWidth: thickness,
    };
  }
  return {
    borderColor: palette.ink,
    borderBottomWidth: thickness,
    borderRightWidth: thickness,
    shadowColor: palette.inkShadow,
    shadowOffset: { width: isPressed ? 1 : 2, height: isPressed ? 1 : 2 },
    shadowOpacity: isPressed ? 0.45 : 1,
    shadowRadius: 0,
  };
}

function buildButtonStyle({
  visual,
  variant,
  elevated,
  isPressed,
  isDisabled,
  loading,
  isDark,
  palette,
}: {
  readonly visual: ButtonVisual;
  readonly variant: ButtonVariant;
  readonly elevated: boolean;
  readonly isPressed: boolean;
  readonly isDisabled: boolean;
  readonly loading: boolean;
  readonly isDark: boolean;
  readonly palette: ThemePalette;
}): ViewStyle {
  const opacityStyle: ViewStyle = loading ? { opacity: 0.9 } : isDisabled ? { opacity: 0.5 } : {};
  const base: ViewStyle = {
    backgroundColor: visual.bg,
    borderColor: visual.border,
    ...opacityStyle,
  };
  if (!elevated && variant !== 'primary') {
    return base;
  }
  return {
    ...base,
    minHeight: elevated ? 50 : undefined,
    ...buildAnalogElevationStyle({ palette, isDark, elevated, isPressed, isDisabled }),
  };
}

const androidSpinnerSize: Record<ButtonSize, number> = {
  sm: 16,
  md: 18,
  lg: 22,
};

function resolveSpinnerSize(size: ButtonSize): 'small' | number {
  return Platform.OS === 'android' ? androidSpinnerSize[size] : 'small';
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
  const { isDark, palette } = useTheme();
  const isDisabled = disabled || loading;
  const spinnerSize = resolveSpinnerSize(size);
  const motion = useInteractivePressState(isDisabled);
  const visual = resolveButtonVisual(
    variant,
    palette,
    isDark,
    !isDisabled && (motion.isHovered || motion.isPressed),
  );
  const baseStyle = buildButtonStyle({
    visual,
    variant,
    elevated,
    isPressed: motion.isPressed,
    isDisabled,
    loading,
    isDark,
    palette,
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

  const handlePress = () => {
    if (isDisabled) {
      return;
    }
    triggerLightHaptic();
    onPress();
  };

  return (
    <AnimatedPressable
      testID={testID}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled: isDisabled, busy: loading }}
      disabled={isDisabled}
      onPress={handlePress}
      onPressIn={motion.pressHandlers.onPressIn}
      onPressOut={motion.pressHandlers.onPressOut}
      onHoverIn={motion.pressHandlers.onHoverIn}
      onHoverOut={motion.pressHandlers.onHoverOut}
      hitSlop={8}
      pressRetentionOffset={12}
      className={cn(
        'flex-row items-center justify-center gap-2 border',
        sizeClass[size],
        className,
      )}
      style={[baseStyle, motionStyle]}
    >
      {loading ? (
        <ActivityIndicator testID={`${testID}.spinner`} size={spinnerSize} color={visual.text} />
      ) : null}
      {!loading && icon ? icon : null}
      <NativeText
        textBreakStrategy="simple"
        className={cn('px-0.5', labelSizeClass[size], underline && 'underline')}
        style={{
          color: visual.text,
          fontFamily: FONT_FAMILIES.sansSemiBold,
          includeFontPadding: false,
        }}
      >
        {label}
      </NativeText>
      {!loading && trailingIcon ? trailingIcon : null}
    </AnimatedPressable>
  );
}
