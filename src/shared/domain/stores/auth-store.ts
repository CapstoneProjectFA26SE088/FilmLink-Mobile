import { createStore } from '@/shared/lib';
import { ExpertApplicationStatus } from '../enums';
import type { ExpertUpgradeApplication, UserAccount } from '../types';

export type AuthStoreState = {
  readonly user: UserAccount | null;
  readonly isAuthenticated: boolean;
  readonly isHydrated: boolean;
  readonly expertApplication: ExpertUpgradeApplication | null;
};

export const authStore = createStore<AuthStoreState>({
  user: null,
  isAuthenticated: false,
  isHydrated: false,
  expertApplication: null,
});

export function logoutUser(): void {
  authStore.setState((prev) => ({
    ...prev,
    user: null,
    isAuthenticated: false,
    expertApplication: null,
  }));
}

export function setAuthUser(user: UserAccount | null): void {
  authStore.setState((prev) => ({
    ...prev,
    user,
    isAuthenticated: user !== null,
    expertApplication: user ? prev.expertApplication : null,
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

export function submitExpertApplication(payload: {
  readonly userId: string;
  readonly fullName: string;
  readonly email: string;
  readonly specialization: string;
  readonly experience: string;
  readonly portfolioUrl?: string;
}): void {
  authStore.setState((prev) => ({
    ...prev,
    expertApplication: {
      ...payload,
      id: `EXP-${Date.now().toString().slice(-4)}`,
      status: ExpertApplicationStatus.PENDING,
      submittedAt: new Date().toISOString(),
    },
  }));
}
