import type { AxiosRequestConfig } from 'axios';

/**
 * Generates a backend-compliant Idempotency-Key ([A-Za-z0-9._:-]{1,150}).
 * Keep one key per logical user submit attempt so retries stay deduplicated.
 */
export function createIdempotencyKey(prefix?: string): string {
  const raw = typeof crypto !== 'undefined' && crypto.randomUUID
    ? crypto.randomUUID()
    : `${Date.now()}-${Math.random().toString(36).slice(2, 12)}`;
  return prefix ? `${prefix}:${raw}` : raw;
}

export function withIdempotencyKey(
  key?: string,
  config?: AxiosRequestConfig,
): AxiosRequestConfig {
  return {
    ...config,
    headers: {
      ...config?.headers,
      'Idempotency-Key': key ?? createIdempotencyKey(),
    },
  };
}
