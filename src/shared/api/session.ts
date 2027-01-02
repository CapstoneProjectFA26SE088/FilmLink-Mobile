import { z } from 'zod';
import {
  createExpoSecureStore,
  createMemorySecureStore,
  createPlatformSecureStore,
  createWebSecureStore,
  type SecureKeyValueStore,
  type WebStorageLike,
} from '@/shared/lib';

export const SUPPORTED_MOBILE_ROLES = ['PHOTOGRAPHER', 'PHOTOGRAPHY_EXPERT'] as const;
export type SupportedMobileRole = (typeof SUPPORTED_MOBILE_ROLES)[number];

export const SESSION_STORAGE_KEY = 'filmlink.session.v1';

export const TokenResponseSchema = z.object({
  accessToken: z.string().min(1),
  refreshToken: z.string().min(1),
  tokenType: z.literal('Bearer').optional(),
  expiresIn: z.number().int().positive(),
  mustChangePassword: z.boolean().optional(),
});
export type TokenResponse = z.infer<typeof TokenResponseSchema>;

export const AuthSessionSchema = z.object({
  accessToken: z.string().min(1),
  refreshToken: z.string().min(1),
  accountId: z.number().int().positive(),
  email: z.string(),
  role: z.enum(SUPPORTED_MOBILE_ROLES),
  accessTokenExpiresAt: z.string(),
  mustChangePassword: z.boolean().optional(),
});
export type AuthSession = z.infer<typeof AuthSessionSchema>;

const AccessTokenClaimsSchema = z.object({
  sub: z.union([z.string(), z.number()]).transform((value) => Number(value)),
  email: z.string().default(''),
  role: z.string(),
  exp: z.number().optional(),
  iat: z.number().optional(),
});
export type AccessTokenClaims = z.infer<typeof AccessTokenClaimsSchema>;

export type SessionStorage = {
  readonly read: () => Promise<AuthSession | null>;
  readonly write: (session: AuthSession) => Promise<void>;
  readonly clear: () => Promise<void>;
};

export {
  createExpoSecureStore,
  createMemorySecureStore,
  createPlatformSecureStore,
  createWebSecureStore,
  type SecureKeyValueStore,
  type WebStorageLike,
};

export function isSupportedMobileRole(role: unknown): role is SupportedMobileRole {
  return typeof role === 'string' && (SUPPORTED_MOBILE_ROLES as readonly string[]).includes(role);
}

function decodeBase64Url(segment: string): string {
  const base64 = segment.replace(/-/g, '+').replace(/_/g, '/');
  const padded = base64.padEnd(base64.length + ((4 - (base64.length % 4)) % 4), '=');
  const binary = atob(padded);
  const percentEncoded = Array.from(
    binary,
    (char) => `%${char.charCodeAt(0).toString(16).padStart(2, '0')}`,
  ).join('');
  return decodeURIComponent(percentEncoded);
}

export function decodeAccessTokenClaims(token: string): AccessTokenClaims | null {
  const payload = token.split('.')[1];
  if (!payload) {
    return null;
  }
  try {
    const parsed = AccessTokenClaimsSchema.safeParse(JSON.parse(decodeBase64Url(payload)));
    if (!parsed.success || !Number.isInteger(parsed.data.sub) || parsed.data.sub <= 0) {
      return null;
    }
    return parsed.data;
  } catch {
    return null;
  }
}

export function sessionFromTokenResponse(
  tokens: TokenResponse,
  now: number = Date.now(),
): AuthSession | null {
  const claims = decodeAccessTokenClaims(tokens.accessToken);
  if (!claims || !isSupportedMobileRole(claims.role)) {
    return null;
  }
  const expiresAtMs = claims.exp ? claims.exp * 1000 : now + tokens.expiresIn * 1000;
  return {
    accessToken: tokens.accessToken,
    refreshToken: tokens.refreshToken,
    accountId: claims.sub,
    email: claims.email,
    role: claims.role,
    accessTokenExpiresAt: new Date(expiresAtMs).toISOString(),
    ...(tokens.mustChangePassword !== undefined
      ? { mustChangePassword: tokens.mustChangePassword }
      : {}),
  };
}

export function isAccessTokenExpired(
  session: AuthSession,
  now: number = Date.now(),
  skewMs = 30_000,
): boolean {
  const expiresAt = Date.parse(session.accessTokenExpiresAt);
  return Number.isNaN(expiresAt) || expiresAt - skewMs <= now;
}

export function createSessionStorage(
  store: SecureKeyValueStore,
  key = SESSION_STORAGE_KEY,
): SessionStorage {
  return {
    read: async () => {
      const raw = await store.getItem(key).catch(() => null);
      if (!raw) {
        return null;
      }
      try {
        const parsed = AuthSessionSchema.safeParse(JSON.parse(raw));
        if (parsed.success) {
          return parsed.data;
        }
      } catch {
        await store.deleteItem(key).catch(() => undefined);
        return null;
      }
      await store.deleteItem(key).catch(() => undefined);
      return null;
    },
    write: async (session) => {
      await store.setItem(key, JSON.stringify(AuthSessionSchema.parse(session)));
    },
    clear: async () => {
      await store.deleteItem(key);
    },
  };
}
