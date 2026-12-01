import * as SecureStore from 'expo-secure-store';
import { Platform } from 'react-native';

export type SecureKeyValueStore = {
  readonly getItem: (key: string) => Promise<string | null>;
  readonly setItem: (key: string, value: string) => Promise<void>;
  readonly deleteItem: (key: string) => Promise<void>;
};

export type WebStorageLike = {
  readonly getItem: (key: string) => string | null;
  readonly setItem: (key: string, value: string) => void;
  readonly removeItem: (key: string) => void;
};

export function createMemorySecureStore(
  initial: Readonly<Record<string, string>> = {},
): SecureKeyValueStore {
  const values = new Map(Object.entries(initial));
  return {
    getItem: async (key) => values.get(key) ?? null,
    setItem: async (key, value) => {
      values.set(key, value);
    },
    deleteItem: async (key) => {
      values.delete(key);
    },
  };
}

export function createWebSecureStore(storage: WebStorageLike): SecureKeyValueStore {
  return {
    getItem: async (key) => {
      try {
        return storage.getItem(key);
      } catch {
        return null;
      }
    },
    setItem: async (key, value) => {
      try {
        storage.setItem(key, value);
      } catch {
        return;
      }
    },
    deleteItem: async (key) => {
      try {
        storage.removeItem(key);
      } catch {
        return;
      }
    },
  };
}

export function createExpoSecureStore(): SecureKeyValueStore {
  const options: SecureStore.SecureStoreOptions = {
    keychainAccessible: SecureStore.AFTER_FIRST_UNLOCK_THIS_DEVICE_ONLY,
  };
  return {
    getItem: async (key) => {
      try {
        return await SecureStore.getItemAsync(key, options);
      } catch {
        await SecureStore.deleteItemAsync(key, options).catch(() => undefined);
        return null;
      }
    },
    setItem: async (key, value) => {
      try {
        await SecureStore.setItemAsync(key, value, options);
      } catch {
        await SecureStore.deleteItemAsync(key, options).catch(() => undefined);
        await SecureStore.setItemAsync(key, value, options);
      }
    },
    deleteItem: async (key) => {
      await SecureStore.deleteItemAsync(key, options).catch(() => undefined);
    },
  };
}

export function resolveWebStorage(): WebStorageLike | null {
  try {
    const candidate = (globalThis as { localStorage?: WebStorageLike }).localStorage;
    if (
      !candidate ||
      typeof candidate.getItem !== 'function' ||
      typeof candidate.setItem !== 'function' ||
      typeof candidate.removeItem !== 'function'
    ) {
      return null;
    }
    return candidate;
  } catch {
    return null;
  }
}

export function createPlatformSecureStore(
  platform: string = Platform.OS,
  webStorage: WebStorageLike | null = resolveWebStorage(),
): SecureKeyValueStore {
  if (platform !== 'web') {
    return createExpoSecureStore();
  }
  return webStorage ? createWebSecureStore(webStorage) : createMemorySecureStore();
}
