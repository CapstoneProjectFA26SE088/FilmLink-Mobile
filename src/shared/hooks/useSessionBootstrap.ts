import { type QueryClient, QueryClientContext } from '@tanstack/react-query';
import { router, useRootNavigationState, useSegments } from 'expo-router';
import { useContext, useEffect } from 'react';
import {
  type AuthSession,
  configureDefaultApiFetch,
  filmLinkApi,
  isSupportedMobileRole,
  purgePrivateQueryCache,
  type SessionEndReason,
  sessionManager,
  type UserAccountResponse,
} from '@/shared/api';
import {
  AccountStatus,
  authStore,
  setAuthHydrated,
  setAuthUser,
  type UserAccount,
} from '@/shared/domain';
import { purgeAccountLocalData, useStore } from '@/shared/lib';
import { createTimeoutFetch } from './timeout';

export function sessionToUserAccount(session: AuthSession): UserAccount {
  const emailName = session.email.split('@')[0]?.trim() || 'FilmLink Member';
  return {
    id: String(session.accountId),
    email: session.email,
    fullName: emailName,
    role: session.role,
    status: AccountStatus.ACTIVE,
    ...(session.mustChangePassword !== undefined
      ? { mustChangePassword: session.mustChangePassword }
      : {}),
    joinedAt: new Date().toISOString(),
  };
}

export function accountResponseToUser(account: UserAccountResponse): UserAccount {
  return {
    id: String(account.id),
    email: account.email,
    fullName: account.fullName,
    phoneNumber: account.phoneNumber ?? undefined,
    role: account.role,
    status: account.status,
    ...(account.avatarUrl ? { avatarUrl: account.avatarUrl } : {}),
    ...(account.mustChangePassword !== undefined
      ? { mustChangePassword: account.mustChangePassword }
      : {}),
    joinedAt: account.createdAt,
  };
}

export type SessionBootstrapState = {
  readonly isHydrated: boolean;
  readonly isAuthenticated: boolean;
};

async function hydrateStoredSession(
  isActive: () => boolean,
  queryClient: QueryClient | undefined,
): Promise<void> {
  const session = await sessionManager.hydrate().catch(() => null);
  if (!isActive()) {
    return;
  }
  if (!session) {
    purgePrivateQueryCache(queryClient);
    setAuthUser(null);
    setAuthHydrated(true);
    return;
  }
  if (!isSupportedMobileRole(session.role)) {
    await sessionManager.endSession('unsupported-role');
    await purgeAccountLocalData(session.accountId).catch(() => undefined);
    if (isActive()) {
      purgePrivateQueryCache(queryClient);
      setAuthUser(null);
      setAuthHydrated(true);
    }
    return;
  }
  setAuthUser(sessionToUserAccount(session));
  setAuthHydrated(true);
  const profile = await filmLinkApi.getMyAccount().catch(() => null);
  if (isActive() && profile && sessionManager.getSession()) {
    setAuthUser(accountResponseToUser(profile));
  }
}

function applySessionChange(
  session: AuthSession | null,
  reason: SessionEndReason | undefined,
  queryClient: QueryClient | undefined,
): void {
  const previousUserId = authStore.getState().user?.id ?? null;
  if (!session) {
    purgePrivateQueryCache(queryClient);
    setAuthUser(null);
    if (reason === 'refresh-rejected' || reason === 'unsupported-role') {
      void purgeAccountLocalData(previousUserId);
    }
    return;
  }
  if (!isSupportedMobileRole(session.role)) {
    void sessionManager.endSession('unsupported-role');
    void purgeAccountLocalData(session.accountId);
    purgePrivateQueryCache(queryClient);
    setAuthUser(null);
    return;
  }
  const currentUser = authStore.getState().user;
  if (currentUser && currentUser.id !== String(session.accountId)) {
    purgePrivateQueryCache(queryClient);
    setAuthUser(sessionToUserAccount(session));
    return;
  }
  if (!currentUser) {
    setAuthUser(sessionToUserAccount(session));
  }
}

export function useSessionBootstrap(): SessionBootstrapState {
  const queryClient = useContext(QueryClientContext);
  const isHydrated = useStore(authStore, (state) => state.isHydrated);
  const isAuthenticated = useStore(authStore, (state) => state.isAuthenticated);
  const segments = useSegments();
  const rootNavigationState = useRootNavigationState();
  const isNavReady = Boolean(rootNavigationState?.key);
  const firstSegment = segments[0];

  useEffect(() => {
    let active = true;
    configureDefaultApiFetch(createTimeoutFetch());
    const unsubscribe = sessionManager.subscribe((session, reason) => {
      if (!active) {
        return;
      }
      applySessionChange(session, reason, queryClient);
    });

    void hydrateStoredSession(() => active, queryClient);

    return () => {
      active = false;
      unsubscribe();
      configureDefaultApiFetch();
    };
  }, [queryClient]);

  useEffect(() => {
    if (!isHydrated || !isNavReady) {
      return;
    }
    const inAuthGroup = firstSegment === '(auth)';
    if (!isAuthenticated && !inAuthGroup) {
      router.replace('/(auth)/login');
    } else if (isAuthenticated && inAuthGroup) {
      router.replace('/(tabs)');
    }
  }, [isHydrated, isNavReady, isAuthenticated, firstSegment]);

  return { isHydrated, isAuthenticated };
}
