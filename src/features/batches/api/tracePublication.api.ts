import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { apiClient, API_BASE_URL } from '@core/api/client';
import { withIdempotencyKey } from '@core/api/idempotency';
import { getSessionVersion } from '@core/api/tokens';
import { ApiError, parseApiError } from '@core/api/problem';
import type { TracePublication } from '../types';

export const publicationKey = (companyId: string, workspaceId: string, batchId: string) => ['company', companyId, 'workspace', workspaceId, 'batches', 'trace-publication', batchId] as const;
const path = (workspaceId: string, batchId: string) => `/workspaces/${encodeURIComponent(workspaceId)}/batches/${encodeURIComponent(batchId)}/trace-publication`;

export function publicationError(error: unknown) {
  const { status } = parseApiError(error);
  return status === 403 ? 'Bạn không có quyền công bố truy xuất trong không gian này.'
    : status === 404 ? 'Không tìm thấy lô hoặc bản công bố trong không gian này.'
    : status === 409 ? 'Thông tin công bố đã thay đổi. Vui lòng tải lại trước khi thao tác.'
    : status === 422 ? 'Chỉ công bố lô đã nhận với số lượng thực nhận lớn hơn 0. Hãy kiểm tra lại phiếu nhận.'
    : status === 429 ? 'Bạn thao tác quá nhanh. Vui lòng thử lại sau.' : 'Chưa hoàn tất thao tác công bố. Vui lòng kiểm tra kết nối và thử lại.';
}

export function useTracePublication(companyId: string, workspaceId: string, batchId: string, enabled: boolean) {
  return useQuery({ queryKey: publicationKey(companyId, workspaceId, batchId), enabled: enabled && !!companyId && !!workspaceId && !!batchId, retry: false,
    queryFn: async ({ signal }) => {
      try { return (await apiClient.get<TracePublication>(path(workspaceId, batchId), { signal })).data; }
      catch (error) { if (parseApiError(error).status === 404) return null; throw error; }
    },
  });
}

export function useTracePublicationMutation(companyId: string, workspaceId: string, batchId: string) {
  const client = useQueryClient(), key = publicationKey(companyId, workspaceId, batchId);
  return useMutation({
    onMutate: () => getSessionVersion(),
    mutationFn: async ({ action, attemptKey }: { action: 'publish' | 'suspend' | 'resume'; attemptKey?: string }) =>
      (await apiClient.post<TracePublication>(path(workspaceId, batchId) + (action === 'publish' ? '' : '/' + action), undefined, action === 'publish' ? withIdempotencyKey(attemptKey) : undefined)).data,
    onSuccess: async (saved, _, session) => {
      if (session !== getSessionVersion()) return;
      await client.cancelQueries({ queryKey: key });
      if (session !== getSessionVersion()) return;
      client.setQueryData(key, saved);
      void client.invalidateQueries({ queryKey: ['public-trace', saved.publicToken] });
      void client.invalidateQueries({ queryKey: ['public-trace-qr', saved.publicToken] });
    },
    onError: (error, _, session) => {
      if (session !== getSessionVersion()) return;
      if ([403, 409, 422].includes(parseApiError(error).status)) {
        void client.invalidateQueries({ queryKey: key });
        void client.invalidateQueries({ queryKey: ['company', companyId, 'workspace', workspaceId, 'batches', 'list'] });
      }
    },
  });
}

export async function fetchTraceQr(token: string, signal: AbortSignal) {
  const response = await fetch(`${API_BASE_URL}/public/trace/${encodeURIComponent(token)}/qr`, { signal, credentials: 'omit', cache: 'no-store', referrerPolicy: 'no-referrer' });
  if (!response.ok) throw new ApiError({ status: response.status, detail: 'Chưa tải được ảnh QR.' });
  const blob = await response.blob();
  if (blob.type.split(';')[0] !== 'image/png' || !blob.size) throw new Error('Ảnh QR trả về chưa hợp lệ.');
  return blob;
}
