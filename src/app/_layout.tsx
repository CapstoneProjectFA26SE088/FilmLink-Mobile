import '../global.css';
import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useAppBootstrap } from '@/shared/hooks';
import { AppProviders } from '@/shared/providers';
import { useTheme } from '@/shared/theme';
import { useModalScreenOptions, useRootStackOptions } from '@/shared/ui';

export { AppErrorFallback as ErrorBoundary } from '@/shared/ui';

function RootNavigator() {
  const { isDark } = useTheme();
  const rootStackOptions = useRootStackOptions();
  const modalScreenOptions = useModalScreenOptions();
  useAppBootstrap();
  return (
    <>
      <StatusBar style={isDark ? 'light' : 'dark'} />
      <Stack screenOptions={rootStackOptions}>
        <Stack.Screen name="(modals)/ai-advisor" options={modalScreenOptions} />
        <Stack.Screen name="(modals)/expert-upgrade" options={modalScreenOptions} />
        <Stack.Screen name="(modals)/negative-preview" options={modalScreenOptions} />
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
