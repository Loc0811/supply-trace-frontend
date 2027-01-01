import axios, { type AxiosError, type InternalAxiosRequestConfig } from 'axios';
import type { Tokens } from '@core/auth/auth.types';
import { parseApiError } from './problem';
import {
  dispatchAuthLogout,
  getAccessToken,
  getRefreshToken,
  getSessionVersion,
  setStoredTokens,
} from './tokens';

const RAW_BASE = import.meta.env.VITE_API_BASE_URL?.trim();
export const API_BASE_URL = RAW_BASE ? `${RAW_BASE.replace(/\/+$/, '')}/api/v1` : '/api/v1';

export const apiClient = axios.create({
  baseURL: API_BASE_URL,
  timeout: 30_000,
  headers: {
    'Content-Type': 'application/json',
  },
});

const AUTH_BYPASS_PATHS = [
  '/auth/login', '/auth/register', '/auth/refresh', '/auth/logout',
  '/auth/password-reset/request', '/auth/password-reset/confirm',
  '/auth/verify-email/confirm',
  '/auth/verify-email/request',
  '/auth/verify-email/preview', '/auth/password-reset/preview',
];

export function isAuthBypassUrl(url = ''): boolean {
  const pathname = new URL(url, 'http://local').pathname.replace(/\/$/, '');
  return AUTH_BYPASS_PATHS.some((path) => pathname === path || pathname === `/api/v1${path}`)
    || pathname.startsWith('/public/trace/') || pathname.startsWith('/api/v1/public/trace/');
}

type SessionRequest = InternalAxiosRequestConfig & { _retry?: boolean; _sessionVersion?: number };

// Attach Bearer access token on every request
apiClient.interceptors.request.use((config: SessionRequest) => {
  config._sessionVersion ??= getSessionVersion();
  const token = getAccessToken();
  if (token && !isAuthBypassUrl(config.url) && !config.headers.Authorization) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

// Single-flight refresh lock: prevents parallel 401s from reusing the same refresh token
// and triggering backend REFRESH_REUSE_DETECTED family revocation.
let activeRefresh: { version: number; promise: Promise<Tokens> } | null = null;

async function refreshSessionSingleFlight(): Promise<Tokens> {
  const version = getSessionVersion();
  if (activeRefresh?.version === version) return activeRefresh.promise;

  const refreshToken = getRefreshToken();
  if (!refreshToken) {
    throw new Error('Missing refresh token');
  }

  const promise = axios
    .post<Tokens>(`${API_BASE_URL}/auth/refresh`, { refreshToken }, { timeout: 15_000 })
    .then(({ data }) => {
      if (version !== getSessionVersion() || getRefreshToken() !== refreshToken) {
        throw new Error('Phiên làm việc đã thay đổi.');
      }
      setStoredTokens({
        accessToken: data.accessToken,
        refreshToken: data.refreshToken,
      });
      return data;
    })
    .finally(() => {
      if (activeRefresh?.promise === promise) activeRefresh = null;
    });

  activeRefresh = { version, promise };
  return promise;
}

apiClient.interceptors.response.use(
  (response) => response,
  async (error: AxiosError) => {
    const originalRequest = error.config as
      | SessionRequest
      | undefined;

    const url = originalRequest?.url ?? '';
    const isAuthBypass = isAuthBypassUrl(url);
    const version = originalRequest?._sessionVersion;

    if (
      error.response?.status === 401 &&
      originalRequest &&
      !originalRequest._retry &&
      !isAuthBypass &&
      version === getSessionVersion() &&
      getRefreshToken()
    ) {
      originalRequest._retry = true;
      try {
        const currentAccess = getAccessToken();
        // A delayed 401 may refer to the access token already replaced by another request.
        const accessToken = currentAccess && originalRequest.headers.Authorization !== `Bearer ${currentAccess}`
          ? currentAccess : (await refreshSessionSingleFlight()).accessToken;
        if (version !== getSessionVersion()) throw new Error('Phiên làm việc đã thay đổi.');
        originalRequest.headers.Authorization = `Bearer ${accessToken}`;
        return apiClient(originalRequest);
      } catch (refreshError) {
        const problem = parseApiError(refreshError);
        if (version === getSessionVersion() && [400, 401, 403].includes(problem.status)) dispatchAuthLogout();
        return Promise.reject(problem);
      }
    }
    if (error.response?.status === 401 && !isAuthBypass && version === getSessionVersion()) dispatchAuthLogout();
    return Promise.reject(parseApiError(error));
  },
);

export default apiClient;
