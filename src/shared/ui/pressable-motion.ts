import { cssInterop } from 'nativewind';
import { useCallback, useMemo, useState } from 'react';
import { Pressable, type ViewStyle } from 'react-native';
import Animated, {
  type AnimatedStyle,
  cubicBezier,
  Easing,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';

export const AnimatedPressable = Animated.createAnimatedComponent(Pressable);

cssInterop(AnimatedPressable, { className: 'style' });

export const ReanimatedPressable = Animated.createAnimatedComponent(Pressable);

const FLEX_CONTAINER_STYLE: ViewStyle = { flex: 1 };
const MIN_WIDTH_ZERO_STYLE: ViewStyle = { minWidth: 0 };
const FLEX_MIN_WIDTH_ZERO_STYLE: ViewStyle = { flex: 1, minWidth: 0 };
const FLEX_GROW_INNER_STYLE: ViewStyle = { flexGrow: 1 };

export function stripFlexOneClass(className?: string): string | undefined {
  if (!className || !/\bflex-1\b/.test(className)) {
    return className;
  }
  return className
    .split(/\s+/)
    .filter((token) => token.length > 0 && token !== 'flex-1')
    .join(' ');
}

export function extractFlexContainerStyle(className?: string): ViewStyle | undefined {
  if (!className) {
    return undefined;
  }
  const hasFlex = /\bflex-1\b/.test(className);
  const hasMinWidthZero = /\bmin-w-0\b/.test(className);
  if (hasFlex && hasMinWidthZero) {
    return FLEX_MIN_WIDTH_ZERO_STYLE;
  }
  if (hasFlex) {
    return FLEX_CONTAINER_STYLE;
  }
  if (hasMinWidthZero) {
    return MIN_WIDTH_ZERO_STYLE;
  }
  return undefined;
}

export function extractInnerFlexGrowStyle(className?: string): ViewStyle | undefined {
  return className && /\bflex-1\b/.test(className) ? FLEX_GROW_INNER_STYLE : undefined;
}

export const PRESS_EASING = cubicBezier(0.23, 1, 0.32, 1);

const PRESS_TIMING_EASING = Easing.bezier(0.23, 1, 0.32, 1);
const PRESS_TIMING_CONFIG = { duration: 120, easing: PRESS_TIMING_EASING } as const;

const NOOP_PRESS_HANDLERS = {
  onPressIn: () => undefined,
  onPressOut: () => undefined,
  onHoverIn: () => undefined,
  onHoverOut: () => undefined,
} as const;

export type PressableMotionState = {
  readonly isPressed: boolean;
  readonly isHovered: boolean;
  readonly reducedMotion: boolean;
  readonly pressHandlers: {
    readonly onPressIn: () => void;
    readonly onPressOut: () => void;
    readonly onHoverIn: () => void;
    readonly onHoverOut: () => void;
  };
};

export function useInteractivePressState(disabled: boolean): PressableMotionState {
  const [isPressed, setIsPressed] = useState(false);
  const [isHovered, setIsHovered] = useState(false);
  const reducedMotion = useReducedMotion();

  const pressHandlers = useMemo(
    () =>
      disabled
        ? NOOP_PRESS_HANDLERS
        : {
            onPressIn: () => setIsPressed(true),
            onPressOut: () => setIsPressed(false),
            onHoverIn: () => setIsHovered(true),
            onHoverOut: () => setIsHovered(false),
          },
    [disabled],
  );

  if (disabled) {
    return {
      isPressed: false,
      isHovered: false,
      reducedMotion,
      pressHandlers,
    };
  }

  return {
    isPressed,
    isHovered,
    reducedMotion,
    pressHandlers,
  };
}

export type InteractiveMotionOptions = {
  readonly isPressed: boolean;
  readonly isHovered: boolean;
  readonly disabled: boolean;
  readonly reducedMotion: boolean;
  readonly pressScale?: number;
  readonly hoverScale?: number;
  readonly activeOpacity?: number;
};

export function buildInteractiveMotionStyle({
  isPressed,
  isHovered,
  disabled,
  reducedMotion,
  pressScale = 0.97,
  hoverScale = 1.015,
  activeOpacity = 0.88,
}: InteractiveMotionOptions): AnimatedStyle<ViewStyle> {
  if (disabled) {
    return {};
  }
  if (reducedMotion) {
    return {
      opacity: isPressed ? activeOpacity : isHovered ? 0.94 : 1,
    };
  }
  const scale = isPressed ? pressScale : isHovered ? hoverScale : 1;
  const opacity = isPressed ? activeOpacity : isHovered ? 0.96 : 1;
  return {
    transform: [{ scale }],
    opacity,
    transitionProperty: ['transform', 'opacity'],
    transitionDuration: '120ms',
    transitionTimingFunction: PRESS_EASING,
  };
}

export type PressableMotionStyleOptions = {
  readonly disabled?: boolean;
  readonly pressScale?: number;
  readonly hoverScale?: number;
  readonly activeOpacity?: number;
};

export type PressableMotionStyleResult = {
  readonly animatedStyle: AnimatedStyle<ViewStyle>;
  readonly pressHandlers: {
    readonly onPressIn: () => void;
    readonly onPressOut: () => void;
    readonly onHoverIn: () => void;
    readonly onHoverOut: () => void;
  };
};

export function usePressableMotionStyle({
  disabled = false,
  pressScale = 0.985,
  hoverScale = 1.01,
  activeOpacity = 0.92,
}: PressableMotionStyleOptions = {}): PressableMotionStyleResult {
  const reducedMotion = useReducedMotion();
  const scale = useSharedValue(1);
  const opacity = useSharedValue(1);

  const animatedStyle = useAnimatedStyle(() => ({
    transform: [{ scale: scale.get() }],
    opacity: opacity.get(),
  }));

  const onPressIn = useCallback(() => {
    if (disabled) {
      return;
    }
    opacity.set(withTiming(activeOpacity, PRESS_TIMING_CONFIG));
    if (!reducedMotion) {
      scale.set(withTiming(pressScale, PRESS_TIMING_CONFIG));
    }
  }, [activeOpacity, disabled, opacity, pressScale, reducedMotion, scale]);

  const onPressOut = useCallback(() => {
    opacity.set(withTiming(1, PRESS_TIMING_CONFIG));
    scale.set(withTiming(1, PRESS_TIMING_CONFIG));
  }, [opacity, scale]);

  const onHoverIn = useCallback(() => {
    if (disabled) {
      return;
    }
    opacity.set(withTiming(0.96, PRESS_TIMING_CONFIG));
    if (!reducedMotion) {
      scale.set(withTiming(hoverScale, PRESS_TIMING_CONFIG));
    }
  }, [disabled, hoverScale, opacity, reducedMotion, scale]);

  const onHoverOut = useCallback(() => {
    opacity.set(withTiming(1, PRESS_TIMING_CONFIG));
    scale.set(withTiming(1, PRESS_TIMING_CONFIG));
  }, [opacity, scale]);

  const pressHandlers = useMemo(
    () => (disabled ? NOOP_PRESS_HANDLERS : { onPressIn, onPressOut, onHoverIn, onHoverOut }),
    [disabled, onHoverIn, onHoverOut, onPressIn, onPressOut],
  );

  return { animatedStyle, pressHandlers };
}
