import '../global.css';
import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useQueryLifecycleSync, useSessionBootstrap, useThemeBootstrap } from '@/shared/hooks';
import { AppProviders } from '@/shared/providers';
import { useTheme } from '@/shared/theme';
import { MODAL_SCREEN_OPTIONS, useRootStackOptions } from '@/shared/ui';

export { AppErrorFallback as ErrorBoundary } from '@/shared/ui';

function RootNavigator() {
  const { isDark } = useTheme();
  useThemeBootstrap();
  useSessionBootstrap();
  useQueryLifecycleSync();
  return (
    <>
      <StatusBar style={isDark ? 'light' : 'dark'} />
      <Stack screenOptions={useRootStackOptions()}>
        <Stack.Screen name="(modals)/ai-advisor" options={MODAL_SCREEN_OPTIONS} />
        <Stack.Screen name="(modals)/expert-upgrade" options={MODAL_SCREEN_OPTIONS} />
        <Stack.Screen name="(modals)/negative-preview" options={MODAL_SCREEN_OPTIONS} />
      </Stack>
    </>
  );
}

export default function RootLayout() {
  return (
    <AppProviders>
      <RootNavigator />
    </AppProviders>
  );
}
