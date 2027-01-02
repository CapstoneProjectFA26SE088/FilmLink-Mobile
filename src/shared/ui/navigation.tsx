import type { Tabs } from 'expo-router';
import { type ComponentProps, useMemo } from 'react';
import { View, type ViewStyle } from 'react-native';
import { useReducedMotion } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { hasOtaUpdateBadge, otaUpdateStore } from '@/shared/domain';
import { triggerLightHaptic, useStore } from '@/shared/lib';
import { FONT_FAMILIES, useTheme } from '@/shared/theme';
import { Icon, type IconName } from './Icon';
import { ReanimatedPressable, usePressableMotionStyle } from './pressable-motion';

export const TAB_BAR_BASE_HEIGHT = 60;
export const TAB_BAR_BASE_PADDING_BOTTOM = 6;
export const TAB_BUTTON_PRESS_SCALE = 0.92;
export const TAB_BUTTON_ACTIVE_OPACITY = 0.8;
export const STACK_ANIMATION_DURATION_MS = 200;
export const REDUCED_ANIMATION_DURATION_MS = 160;
export const MODAL_ANIMATION_DURATION_MS = 220;

const TAB_BUTTON_LAYOUT_STYLE: ViewStyle = {
  alignItems: 'center',
  justifyContent: 'center',
  paddingHorizontal: 2,
  paddingVertical: 4,
};

type ScreenOptions = Extract<
  NonNullable<ComponentProps<typeof Tabs.Screen>['options']>,
  Record<string, unknown>
>;
type TabsOptions = Extract<
  NonNullable<ComponentProps<typeof Tabs>['screenOptions']>,
  Record<string, unknown>
>;
type TabBarButtonProps = Parameters<NonNullable<TabsOptions['tabBarButton']>>[0];

export function TabBarButton({
  children,
  style,
  disabled,
  pressOpacity: _pressOpacity,
  hoverEffect: _hoverEffect,
  onPressIn,
  onPressOut,
  onHoverIn,
  onHoverOut,
  ...rest
}: TabBarButtonProps) {
  const isDisabled = Boolean(disabled);
  const { animatedStyle, pressHandlers } = usePressableMotionStyle({
    disabled: isDisabled,
    pressScale: TAB_BUTTON_PRESS_SCALE,
    hoverScale: 1.02,
    activeOpacity: TAB_BUTTON_ACTIVE_OPACITY,
  });

  return (
    <ReanimatedPressable
      {...(rest as Omit<ComponentProps<typeof ReanimatedPressable>, 'style' | 'children'>)}
      disabled={isDisabled}
      style={[style, TAB_BUTTON_LAYOUT_STYLE, animatedStyle]}
      onPressIn={(event) => {
        if (!isDisabled) {
          pressHandlers.onPressIn();
          triggerLightHaptic();
        }
        onPressIn?.(event);
      }}
      onPressOut={(event) => {
        pressHandlers.onPressOut();
        onPressOut?.(event);
      }}
      onHoverIn={(event) => {
        pressHandlers.onHoverIn();
        onHoverIn?.(event);
      }}
      onHoverOut={(event) => {
        pressHandlers.onHoverOut();
        onHoverOut?.(event);
      }}
    >
      {children}
    </ReanimatedPressable>
  );
}

function renderTabBarButton(props: TabBarButtonProps) {
  return <TabBarButton {...props} />;
}

export function tabScreenOptions(title: string, icon: IconName, href?: null): ScreenOptions {
  return {
    title,
    href,
    tabBarIcon: ({ color, size }: { readonly color: unknown; readonly size: number }) => (
      <Icon name={icon} color={color ? String(color) : null} size={size} />
    ),
  };
}

export function useProfileTabOptions(): ScreenOptions {
  const { palette } = useTheme();
  const showUpdateDot = useStore(otaUpdateStore, hasOtaUpdateBadge);

  return useMemo<ScreenOptions>(
    () => ({
      title: 'Hồ sơ',
      tabBarAccessibilityLabel: showUpdateDot ? 'Hồ sơ, có bản cập nhật mới' : 'Hồ sơ',
      tabBarIcon: ({ color, size }: { readonly color: unknown; readonly size: number }) => (
        <View className="relative items-center justify-center">
          <Icon name="person-outline" color={color ? String(color) : null} size={size} />
          {showUpdateDot ? (
            <View
              testID="tab.profile.update-dot"
              className="absolute -right-1 -top-0.5 h-2 w-2 rounded-full border"
              style={{
                backgroundColor: palette.brand,
                borderColor: palette.surface,
              }}
            />
          ) : null}
        </View>
      ),
    }),
    [palette.brand, palette.surface, showUpdateDot],
  );
}

export function useTabScreenTheme(): TabsOptions {
  const { palette } = useTheme();
  const insets = useSafeAreaInsets();
  const bottomInset = Math.max(0, insets.bottom);
  return useMemo<TabsOptions>(
    () => ({
      headerShown: false,
      lazy: true,
      animation: 'none',
      tabBarButton: renderTabBarButton,
      tabBarShowLabel: true,
      tabBarActiveTintColor: palette.brand,
      tabBarInactiveTintColor: palette.textMuted,
      tabBarItemStyle: {
        paddingHorizontal: 0,
      },
      tabBarLabelStyle: {
        fontFamily: FONT_FAMILIES.sansSemiBold,
        fontSize: 9,
        lineHeight: 11,
        letterSpacing: -0.2,
        width: '100%',
        textAlign: 'center',
      },
      tabBarStyle: {
        backgroundColor: palette.surface,
        borderTopColor: palette.border,
        borderTopWidth: 1,
        height: TAB_BAR_BASE_HEIGHT + bottomInset,
        paddingTop: 4,
        paddingBottom: TAB_BAR_BASE_PADDING_BOTTOM + bottomInset,
      },
    }),
    [palette.brand, palette.textMuted, palette.surface, palette.border, bottomInset],
  );
}

export const MODAL_SCREEN_OPTIONS = {
  presentation: 'modal',
  animation: 'slide_from_bottom',
  animationDuration: MODAL_ANIMATION_DURATION_MS,
} as const;

export function useModalScreenOptions() {
  const reducedMotion = useReducedMotion();
  return useMemo(
    () => ({
      presentation: 'modal' as const,
      animation: reducedMotion ? ('fade' as const) : ('slide_from_bottom' as const),
      animationDuration: reducedMotion
        ? REDUCED_ANIMATION_DURATION_MS
        : MODAL_ANIMATION_DURATION_MS,
    }),
    [reducedMotion],
  );
}

export function useRootStackOptions() {
  const { palette } = useTheme();
  const reducedMotion = useReducedMotion();
  return useMemo(
    () => ({
      headerShown: false,
      freezeOnBlur: false,
      animation: reducedMotion ? ('fade' as const) : ('slide_from_right' as const),
      animationDuration: reducedMotion
        ? REDUCED_ANIMATION_DURATION_MS
        : STACK_ANIMATION_DURATION_MS,
      contentStyle: { backgroundColor: palette.background },
    }),
    [palette.background, reducedMotion],
  );
}
