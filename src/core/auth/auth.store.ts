import { create } from 'zustand';
import {
  AUTH_LOGOUT_EVENT,
  AUTH_TOKENS_UPDATED_EVENT,
  clearStoredTokens,
  getAccessToken,
  getRefreshToken,
  setStoredTokens,
  type StoredTokens,
} from '@core/api/tokens';
import type { BundleCode } from '@shared/types/common';
import type { ActorContext, Tokens } from './auth.types';

interface AuthState {
  accessToken: string | null;
  refreshToken: string | null;
  actor: ActorContext | null;
  isAuthenticated: boolean;

  setSession: (tokens: Pick<Tokens, 'accessToken' | 'refreshToken'>) => void;
  setActor: (actor: ActorContext | null) => void;
  clearSession: () => void;

  hasBundle: (bundle: BundleCode) => boolean;
  hasAnyBundle: (bundles: BundleCode[]) => boolean;
  hasSystemRole: (role: string) => boolean;
}

const initialAccess = typeof window !== 'undefined' ? getAccessToken() : null;
const initialRefresh = typeof window !== 'undefined' ? getRefreshToken() : null;

export const useAuthStore = create<AuthState>((set, get) => ({
  accessToken: initialAccess,
  refreshToken: initialRefresh,
  actor: null,
  isAuthenticated: Boolean(initialAccess && initialRefresh),

  setSession: ({ accessToken, refreshToken }) => {
    setStoredTokens({ accessToken, refreshToken });
    set({
      accessToken,
      refreshToken,
      isAuthenticated: true,
    });
  },

  setActor: (actor) => set({ actor }),

  clearSession: () => {
    clearStoredTokens();
    set({
      accessToken: null,
      refreshToken: null,
      actor: null,
      isAuthenticated: false,
    });
  },

  hasBundle: (bundle) => get().actor?.bundles.includes(bundle) ?? false,

  hasAnyBundle: (bundles) => {
    const owned = get().actor?.bundles ?? [];
    return bundles.some((b) => owned.includes(b));
  },

  hasSystemRole: (role) => get().actor?.systemRoles.includes(role) ?? false,
}));

if (typeof window !== 'undefined') {
  window.addEventListener(AUTH_LOGOUT_EVENT, () => {
    useAuthStore.getState().clearSession();
  });

  window.addEventListener(AUTH_TOKENS_UPDATED_EVENT, (event) => {
    const detail = (event as CustomEvent<StoredTokens>).detail;
    if (detail) {
      useAuthStore.setState({
        accessToken: detail.accessToken,
        refreshToken: detail.refreshToken,
        isAuthenticated: true,
      });
    }
  });
}
