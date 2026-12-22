import type { Tabs } from 'expo-router';
import type { ComponentProps } from 'react';
import { FONT_FAMILIES, useTheme } from '@/shared/theme';
import { Icon, type IconName } from './Icon';

type ScreenOptions = Extract<
  NonNullable<ComponentProps<typeof Tabs.Screen>['options']>,
  Record<string, unknown>
>;
type TabsOptions = Extract<
  NonNullable<ComponentProps<typeof Tabs>['screenOptions']>,
  Record<string, unknown>
>;

export function tabScreenOptions(title: string, icon: IconName, href?: null): ScreenOptions {
  return {
    title,
    href,
    tabBarIcon: ({ color, size }: { readonly color: unknown; readonly size: number }) => (
      <Icon name={icon} color={color ? String(color) : null} size={size} />
    ),
  };
}

export function useTabScreenTheme(): TabsOptions {
  const { palette } = useTheme();
  return {
    headerShown: false,
    lazy: true,
    freezeOnBlur: true,
    animation: 'none',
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
    },
    tabBarStyle: {
      backgroundColor: palette.surface,
      borderTopColor: palette.border,
      borderTopWidth: 1,
      height: 60,
      paddingTop: 4,
      paddingBottom: 6,
    },
  };
}

export const MODAL_SCREEN_OPTIONS = {
  presentation: 'modal',
  animation: 'slide_from_bottom',
} as const;

export function useRootStackOptions() {
  const { palette } = useTheme();
  return {
    headerShown: false,
    freezeOnBlur: true,
    contentStyle: { backgroundColor: palette.background },
  } as const;
}
