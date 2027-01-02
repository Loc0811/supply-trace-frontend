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
  loginNotice: string | null;

  setSession: (tokens: Pick<Tokens, 'accessToken' | 'refreshToken'>) => void;
  setActor: (actor: ActorContext | null) => void;
  clearSession: (notice?: string) => void;

  hasBundle: (bundle: BundleCode) => boolean;
  hasAnyBundle: (bundles: BundleCode[]) => boolean;
  hasSystemRole: (role: string) => boolean;
  hasCompanyPermission: (code: string) => boolean;
  hasAnyCompanyPermission: (codes: string[]) => boolean;
  hasWorkspacePermission: (workspaceId: string, code: string) => boolean;
  hasAnyWorkspacePermission: (workspaceId: string, codes: string[]) => boolean;
}

const initialAccess = typeof window !== 'undefined' ? getAccessToken() : null;
const initialRefresh = typeof window !== 'undefined' ? getRefreshToken() : null;

export const useAuthStore = create<AuthState>((set, get) => ({
  accessToken: initialAccess,
  refreshToken: initialRefresh,
  actor: null,
  isAuthenticated: Boolean(initialAccess && initialRefresh),
  loginNotice: null,

  setSession: ({ accessToken, refreshToken }) => {
    setStoredTokens({ accessToken, refreshToken });
    set({
      accessToken,
      refreshToken,
      isAuthenticated: true,
      loginNotice: null,
    });
  },

  setActor: (actor) => set({ actor }),

  clearSession: (notice) => {
    clearStoredTokens();
    set({
      accessToken: null,
      refreshToken: null,
      actor: null,
      isAuthenticated: false,
      loginNotice: notice ?? null,
    });
  },

  hasBundle: (bundle) => get().actor?.bundles.includes(bundle) ?? false,

  hasAnyBundle: (bundles) => {
    const owned = get().actor?.bundles ?? [];
    return bundles.some((b) => owned.includes(b));
  },

  hasSystemRole: (role) => get().actor?.systemRoles.includes(role) ?? false,

  hasCompanyPermission: (code) =>
    get().actor?.companyPermissions?.includes(code) ?? false,

  hasAnyCompanyPermission: (codes) => {
    const owned = get().actor?.companyPermissions ?? [];
    return codes.some((code) => owned.includes(code));
  },

  hasWorkspacePermission: (workspaceId, code) =>
    get().actor?.workspaces.find((w) => w.id === workspaceId)?.permissions?.includes(code) ?? false,

  hasAnyWorkspacePermission: (workspaceId, codes) => {
    const owned = get().actor?.workspaces.find((w) => w.id === workspaceId)?.permissions ?? [];
    return codes.some((code) => owned.includes(code));
  },
}));

if (typeof window !== 'undefined') {
  window.addEventListener(AUTH_LOGOUT_EVENT, (event) => {
    const notice = (event as CustomEvent<{ notice?: unknown }>).detail?.notice;
    useAuthStore.getState().clearSession(typeof notice === 'string' ? notice : undefined);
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
