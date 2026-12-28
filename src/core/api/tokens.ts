const ACCESS_TOKEN_KEY = 'supply_trace_access_token';
const REFRESH_TOKEN_KEY = 'supply_trace_refresh_token';
let sessionVersion = 0;

export function getSessionVersion(): number { return sessionVersion; }

export const AUTH_LOGOUT_EVENT = 'supply-trace:auth-logout';
export const AUTH_TOKENS_UPDATED_EVENT = 'supply-trace:auth-tokens-updated';

export interface StoredTokens {
  accessToken: string;
  refreshToken: string;
}

export function getAccessToken(): string | null {
  return localStorage.getItem(ACCESS_TOKEN_KEY);
}

export function getRefreshToken(): string | null {
  return localStorage.getItem(REFRESH_TOKEN_KEY);
}

export function setStoredTokens(tokens: StoredTokens): void {
  localStorage.setItem(ACCESS_TOKEN_KEY, tokens.accessToken);
  localStorage.setItem(REFRESH_TOKEN_KEY, tokens.refreshToken);
  window.dispatchEvent(new CustomEvent(AUTH_TOKENS_UPDATED_EVENT, { detail: tokens }));
}

export function clearStoredTokens(): void {
  sessionVersion += 1;
  localStorage.removeItem(ACCESS_TOKEN_KEY);
  localStorage.removeItem(REFRESH_TOKEN_KEY);
}

export function dispatchAuthLogout(): void {
  clearStoredTokens();
  window.dispatchEvent(new CustomEvent(AUTH_LOGOUT_EVENT));
}
