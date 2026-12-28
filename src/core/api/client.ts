import axios, { type AxiosError, type InternalAxiosRequestConfig } from 'axios';
import type { Tokens } from '@core/auth/auth.types';
import { parseApiError } from './problem';
import {
  dispatchAuthLogout,
  getAccessToken,
  getRefreshToken,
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

const AUTH_BYPASS_PATHS = ['/auth/login', '/auth/register', '/auth/refresh'];

// Attach Bearer access token on every request
apiClient.interceptors.request.use((config: InternalAxiosRequestConfig) => {
  const token = getAccessToken();
  if (token && !AUTH_BYPASS_PATHS.includes(config.url ?? '') && !config.headers.Authorization) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

// Single-flight refresh lock: prevents parallel 401s from reusing the same refresh token
// and triggering backend REFRESH_REUSE_DETECTED family revocation.
let activeRefreshPromise: Promise<Tokens> | null = null;

async function refreshSessionSingleFlight(): Promise<Tokens> {
  if (activeRefreshPromise) return activeRefreshPromise;

  const refreshToken = getRefreshToken();
  if (!refreshToken) {
    throw new Error('Missing refresh token');
  }

  activeRefreshPromise = axios
    .post<Tokens>(`${API_BASE_URL}/auth/refresh`, { refreshToken }, { timeout: 15_000 })
    .then(({ data }) => {
      setStoredTokens({
        accessToken: data.accessToken,
        refreshToken: data.refreshToken,
      });
      return data;
    })
    .finally(() => {
      activeRefreshPromise = null;
    });

  return activeRefreshPromise;
}

apiClient.interceptors.response.use(
  (response) => response,
  async (error: AxiosError) => {
    const originalRequest = error.config as
      | (InternalAxiosRequestConfig & { _retry?: boolean })
      | undefined;

    const url = originalRequest?.url ?? '';
    const isAuthBypass = AUTH_BYPASS_PATHS.some((path) => url.includes(path));

    if (
      error.response?.status === 401 &&
      originalRequest &&
      !originalRequest._retry &&
      !isAuthBypass &&
      getRefreshToken()
    ) {
      originalRequest._retry = true;
      try {
        const refreshed = await refreshSessionSingleFlight();
        originalRequest.headers.Authorization = `Bearer ${refreshed.accessToken}`;
        return apiClient(originalRequest);
      } catch {
        dispatchAuthLogout();
        return Promise.reject(parseApiError(error));
      }
    }

    return Promise.reject(parseApiError(error));
  },
);

export default apiClient;
