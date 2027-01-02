import { createStore } from '@/shared/lib';
import type { UserAccount } from '../types';
import { clearHandoffStore } from './handoff-store';

export type AuthStoreState = {
  readonly user: UserAccount | null;
  readonly isAuthenticated: boolean;
  readonly isHydrated: boolean;
};

export const authStore = createStore<AuthStoreState>({
  user: null,
  isAuthenticated: false,
  isHydrated: false,
});

export function logoutUser(): void {
  clearHandoffStore();
  authStore.setState((prev) => ({
    ...prev,
    user: null,
    isAuthenticated: false,
  }));
}

export function setAuthUser(user: UserAccount | null): void {
  if (user === null) {
    clearHandoffStore();
  }
  authStore.setState((prev) => ({
    ...prev,
    user,
    isAuthenticated: user !== null,
  }));
}

export function setAuthHydrated(isHydrated: boolean): void {
  authStore.setState((prev) => ({
    ...prev,
    isHydrated,
  }));
}

export function updateProfile(updates: Partial<UserAccount>): void {
  authStore.setState((prev) => ({
    ...prev,
    user: prev.user ? { ...prev.user, ...updates } : null,
  }));
}
