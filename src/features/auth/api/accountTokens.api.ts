import { apiClient } from '@core/api/client';
import { parseApiError } from '@core/api/problem';

export const accountTokensApi = {
  async previewVerification(token: string, signal?: AbortSignal): Promise<{ email: string }> {
    return (await apiClient.post<{ email: string }>('/auth/verify-email/preview', { token }, { signal })).data;
  },
  async previewPasswordReset(token: string, signal?: AbortSignal): Promise<{ email: string }> {
    return (await apiClient.post<{ email: string }>('/auth/password-reset/preview', { token }, { signal })).data;
  },
  async requestPasswordReset(email: string, signal?: AbortSignal): Promise<void> {
    await apiClient.post('/auth/password-reset/request', { email }, { signal });
  },
  async confirmPasswordReset(token: string, newPassword: string, signal?: AbortSignal): Promise<void> {
    await apiClient.post('/auth/password-reset/confirm', { token, newPassword }, { signal });
  },
  async requestVerification(email: string, signal?: AbortSignal): Promise<void> {
    await apiClient.post('/auth/verify-email/request', { email }, { signal });
  },
  async confirmVerification(token: string, signal?: AbortSignal): Promise<void> {
    await apiClient.post('/auth/verify-email/confirm', { token }, { signal });
  },
  async changePassword(currentPassword: string, newPassword: string, signal?: AbortSignal): Promise<void> {
    await apiClient.post('/auth/change-password', { currentPassword, newPassword }, { signal });
  },
};

export function accountTokenError(error: unknown, invalidTokenMessage?: string) {
  const { status, retryAfterSeconds } = parseApiError(error);
  return status === 429 ? `Bạn thao tác quá nhanh. Vui lòng thử lại${retryAfterSeconds ? ` sau ${retryAfterSeconds} giây` : ' sau'}.`
    : invalidTokenMessage && [400, 422].includes(status) ? invalidTokenMessage
    : status === 403 ? 'Bạn không có quyền thực hiện thao tác này.'
    : status === 0 ? 'Không thể kết nối máy chủ. Vui lòng kiểm tra mạng và thử lại.'
    : 'Chưa thể xử lý yêu cầu. Vui lòng thử lại sau.';
}
