import { openURL } from 'expo-linking';

export type UrlSafetyOptions = {
  readonly allowHttp?: boolean;
};

export type OpenSafeUrlOptions = UrlSafetyOptions & {
  readonly openFn?: (url: string) => Promise<unknown>;
};

const ALLOWED_LOCAL_MEDIA_PROTOCOLS = new Set([
  'file:',
  'content:',
  'ph:',
  'assets-library:',
  'blob:',
]);

export function isRuntimeDev(): boolean {
  return typeof __DEV__ === 'boolean' ? __DEV__ : true;
}

function hasControlChars(value: string): boolean {
  for (let index = 0; index < value.length; index += 1) {
    const code = value.charCodeAt(index);
    if (code <= 31 || code === 127) {
      return true;
    }
  }
  return false;
}

function parseUrlSafely(raw: string): URL | null {
  const trimmed = raw.trim();
  if (!trimmed || hasControlChars(trimmed)) {
    return null;
  }
  try {
    return new URL(trimmed);
  } catch {
    return null;
  }
}

export function hasUrlCredentials(parsed: URL): boolean {
  return parsed.username.length > 0 || parsed.password.length > 0;
}

export function isSafeExternalUrl(
  rawUrl: string,
  { allowHttp = isRuntimeDev() }: UrlSafetyOptions = {},
): boolean {
  const parsed = parseUrlSafely(rawUrl);
  if (!parsed?.hostname || hasUrlCredentials(parsed)) {
    return false;
  }
  if (parsed.protocol === 'https:') {
    return true;
  }
  return allowHttp && parsed.protocol === 'http:';
}

const ALLOWED_DATA_MEDIA_PREFIXES = ['data:image/jpeg;base64,', 'data:image/png;base64,'];

export function isAllowedMediaUri(
  rawUri: string,
  { allowHttp = isRuntimeDev() }: UrlSafetyOptions = {},
): boolean {
  const trimmed = rawUri.trim();
  const normalizedLower = trimmed.toLowerCase();
  if (ALLOWED_DATA_MEDIA_PREFIXES.some((prefix) => normalizedLower.startsWith(prefix))) {
    return !hasControlChars(trimmed);
  }
  const parsed = parseUrlSafely(rawUri);
  if (!parsed) {
    return false;
  }
  if (ALLOWED_LOCAL_MEDIA_PROTOCOLS.has(parsed.protocol)) {
    return true;
  }
  if (hasUrlCredentials(parsed) || !parsed.hostname) {
    return false;
  }
  if (parsed.protocol === 'https:') {
    return true;
  }
  return allowHttp && parsed.protocol === 'http:';
}

export function sanitizeVnpayCheckoutUrl(
  rawUrl: string,
  options: UrlSafetyOptions = {},
): string | null {
  const trimmed = rawUrl.trim();
  return isSafeExternalUrl(trimmed, options) ? trimmed : null;
}

export async function openSafeExternalUrl(
  rawUrl: string,
  { allowHttp = isRuntimeDev(), openFn = openURL }: OpenSafeUrlOptions = {},
): Promise<boolean> {
  const trimmed = rawUrl.trim();
  if (!isSafeExternalUrl(trimmed, { allowHttp })) {
    return false;
  }
  try {
    await openFn(trimmed);
    return true;
  } catch {
    return false;
  }
}
