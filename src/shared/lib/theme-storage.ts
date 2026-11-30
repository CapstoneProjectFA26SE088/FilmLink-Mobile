import { z } from 'zod';
import { createPlatformSecureStore, type SecureKeyValueStore } from './secure-kv-storage';

export const THEME_PREFERENCE_STORAGE_KEY = 'filmlink.theme.preference.v1';

export const StoredThemePreferenceSchema = z.enum(['light', 'dark', 'system']);
export type StoredThemePreference = z.infer<typeof StoredThemePreferenceSchema>;

export type ThemePreferenceStorage = {
  readonly read: () => Promise<StoredThemePreference | null>;
  readonly write: (preference: StoredThemePreference) => Promise<void>;
  readonly clear: () => Promise<void>;
};

export function createThemePreferenceStorage(
  store: SecureKeyValueStore,
  key = THEME_PREFERENCE_STORAGE_KEY,
): ThemePreferenceStorage {
  return {
    read: async () => {
      const raw = await store.getItem(key).catch(() => null);
      if (!raw) {
        return null;
      }
      const parsed = StoredThemePreferenceSchema.safeParse(raw);
      if (parsed.success) {
        return parsed.data;
      }
      await store.deleteItem(key).catch(() => undefined);
      return null;
    },
    write: async (preference) => {
      await store.setItem(key, StoredThemePreferenceSchema.parse(preference));
    },
    clear: async () => {
      await store.deleteItem(key);
    },
  };
}

let defaultThemeStorage: ThemePreferenceStorage | null = null;

export function getDefaultThemeStorage(): ThemePreferenceStorage {
  if (!defaultThemeStorage) {
    defaultThemeStorage = createThemePreferenceStorage(createPlatformSecureStore());
  }
  return defaultThemeStorage;
}

export function setDefaultThemeStorage(storage: ThemePreferenceStorage | null): void {
  defaultThemeStorage = storage;
}

export function resetDefaultThemeStorage(): void {
  setDefaultThemeStorage(null);
}
