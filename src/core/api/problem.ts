import axios from 'axios';
import type { FieldErrorItem, ProblemDetail } from '@shared/types/common';

export class ApiError extends Error {
  readonly code?: string;
  readonly status: number;
  readonly detail: string;
  readonly correlationId?: string;
  readonly fieldErrors: Record<string, string>;
  readonly errors: FieldErrorItem[];
  readonly retryAfterSeconds?: number;

  constructor(params: {
    code?: string;
    status: number;
    detail: string;
    correlationId?: string;
    errors?: FieldErrorItem[];
    retryAfterSeconds?: number;
  }) {
    super(params.detail);
    this.name = 'ApiError';
    this.code = params.code;
    this.status = params.status;
    this.detail = params.detail;
    this.correlationId = params.correlationId;
    this.errors = params.errors ?? [];
    this.fieldErrors = Object.fromEntries(this.errors.map((e) => [e.field, e.message]));
    this.retryAfterSeconds = params.retryAfterSeconds;
  }
}

export function parseApiError(error: unknown): ApiError {
  if (error instanceof ApiError) return error;

  if (axios.isAxiosError(error)) {
    const status = error.response?.status ?? 0;
    const data = error.response?.data as Partial<ProblemDetail> | undefined;
    const retryHeader = error.response?.headers?.['retry-after'];
    const parsedRetry = retryHeader ? Number.parseInt(String(retryHeader), 10) : undefined;
    const retryAfterSeconds = Number.isFinite(parsedRetry) ? parsedRetry : undefined;

    if (status === 429) {
      const waitText = retryAfterSeconds ? ` Vui lòng thử lại sau ${retryAfterSeconds} giây.` : '';
      return new ApiError({
        code: typeof data?.code === 'string' ? data.code : undefined,
        status: 429,
        detail: (data?.detail || 'Bạn gửi yêu cầu quá nhanh.') + waitText,
        correlationId: data?.correlationId,
        retryAfterSeconds,
      });
    }

    return new ApiError({
      code: typeof data?.code === 'string' ? data.code : undefined,
      status,
      detail:
        data?.detail ||
        data?.title ||
        (status === 0
          ? 'Không thể kết nối tới máy chủ. Kiểm tra lại kết nối mạng.'
          : 'Đã xảy ra lỗi khi xử lý yêu cầu.'),
      correlationId: data?.correlationId,
      errors: Array.isArray(data?.errors) ? data.errors : [],
      retryAfterSeconds,
    });
  }

  return new ApiError({
    status: 0,
    detail: error instanceof Error ? error.message : 'Đã xảy ra lỗi không xác định.',
  });
}
