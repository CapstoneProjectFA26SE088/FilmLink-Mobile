import { cssInterop } from 'nativewind';
import { useState } from 'react';
import { Pressable, type ViewStyle } from 'react-native';
import Animated, {
  type AnimatedStyle,
  cubicBezier,
  useReducedMotion,
} from 'react-native-reanimated';

export const AnimatedPressable = Animated.createAnimatedComponent(Pressable);

cssInterop(AnimatedPressable, { className: 'style' });

export const PRESS_EASING = cubicBezier(0.23, 1, 0.32, 1);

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

  if (disabled) {
    return {
      isPressed: false,
      isHovered: false,
      reducedMotion,
      pressHandlers: {
        onPressIn: () => undefined,
        onPressOut: () => undefined,
        onHoverIn: () => undefined,
        onHoverOut: () => undefined,
      },
    };
  }

  return {
    isPressed,
    isHovered,
    reducedMotion,
    pressHandlers: {
      onPressIn: () => setIsPressed(true),
      onPressOut: () => setIsPressed(false),
      onHoverIn: () => setIsHovered(true),
      onHoverOut: () => setIsHovered(false),
    },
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
