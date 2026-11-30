import { colorScheme } from 'nativewind';
import { useColorScheme } from 'react-native';
import {
  createStore,
  getDefaultThemeStorage,
  type ThemePreferenceStorage,
  useStore,
} from '@/shared/lib';
import { darkPalette, lightPalette, type ThemePalette } from './tokens';

export type ThemePreference = 'light' | 'dark' | 'system';
export type ResolvedTheme = 'light' | 'dark';

export const themeStore = createStore<{
  readonly preference: ThemePreference;
  readonly hasExplicitChange: boolean;
}>({
  preference: 'system',
  hasExplicitChange: false,
});

function applyColorScheme(preference: ThemePreference): void {
  try {
    colorScheme.set(preference);
  } catch {
    return;
  }
}

export function resolveThemeMode(
  preference: ThemePreference,
  systemScheme: 'light' | 'dark' | 'unspecified' | null | undefined,
): ResolvedTheme {
  if (preference === 'light' || preference === 'dark') {
    return preference;
  }
  return systemScheme === 'dark' ? 'dark' : 'light';
}

export function nextThemePreference(current: ThemePreference): ThemePreference {
  switch (current) {
    case 'system':
      return 'light';
    case 'light':
      return 'dark';
    case 'dark':
      return 'system';
  }
}

export function getThemePalette(resolved: ResolvedTheme): ThemePalette {
  return resolved === 'dark' ? darkPalette : lightPalette;
}

export function setThemePreference(preference: ThemePreference): void {
  themeStore.setState({ preference, hasExplicitChange: true });
  applyColorScheme(preference);
  void getDefaultThemeStorage()
    .write(preference)
    .catch(() => undefined);
}

export async function hydrateThemePreference(
  isActive: () => boolean = () => true,
  storage: ThemePreferenceStorage = getDefaultThemeStorage(),
): Promise<ThemePreference> {
  if (!isActive()) {
    return themeStore.getState().preference;
  }
  const stored = await storage.read().catch(() => null);
  if (!isActive() || !stored || themeStore.getState().hasExplicitChange) {
    return themeStore.getState().preference;
  }
  themeStore.setState((prev) => (prev.hasExplicitChange ? prev : { ...prev, preference: stored }));
  applyColorScheme(stored);
  return stored;
}

export function cycleThemePreference(): void {
  setThemePreference(nextThemePreference(themeStore.getState().preference));
}

export type ActiveTheme = {
  readonly preference: ThemePreference;
  readonly resolvedTheme: ResolvedTheme;
  readonly isDark: boolean;
  readonly palette: ThemePalette;
  readonly setPreference: (preference: ThemePreference) => void;
  readonly cyclePreference: () => void;
};

export function useTheme(): ActiveTheme {
  const systemScheme = useColorScheme();
  const preference = useStore(themeStore, (state) => state.preference);
  const resolvedTheme = resolveThemeMode(preference, systemScheme);
  return {
    preference,
    resolvedTheme,
    isDark: resolvedTheme === 'dark',
    palette: getThemePalette(resolvedTheme),
    setPreference: setThemePreference,
    cyclePreference: cycleThemePreference,
  };
}
