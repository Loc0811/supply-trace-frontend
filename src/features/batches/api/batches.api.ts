import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { apiClient } from '@core/api/client';
import { getSessionVersion } from '@core/api/tokens';
import { parseApiError } from '@core/api/problem';
import type { PageResponse } from '@shared/types/common';
import type { BatchChange, BatchOrderSummary, BatchView } from '../types';

const key = (companyId: string) => ['company', companyId, 'batches'] as const;
const path = (companyId: string) => `/companies/${companyId}/batches`;

export function useSupplierBatches(companyId: string) {
  return useQuery({
    queryKey: [...key(companyId), 'list'], enabled: !!companyId, retry: false,
    queryFn: async ({ signal }) => {
      const items = new Map<string, BatchView>();
      for (let page = 0; page < 20; page++) {
        const params = new URLSearchParams({ page: String(page), size: '100' });
        params.append('sort', 'createdAt,desc'); params.append('sort', 'id,desc');
        const { data } = await apiClient.get<PageResponse<BatchView>>(path(companyId), { signal, params });
        data.content.forEach((item) => items.set(item.id, item));
        if (page + 1 >= data.totalPages) return [...items.values()];
      }
      throw new Error('Chưa tải được đầy đủ danh sách lô. Vui lòng thử lại.');
    },
  });
}

export function useSupplierBatch(companyId: string, batchId: string) {
  return useQuery({
    queryKey: [...key(companyId), 'detail', batchId], enabled: !!companyId && !!batchId, retry: false,
    queryFn: async ({ signal }) => (await apiClient.get<BatchView>(`${path(companyId)}/${encodeURIComponent(batchId)}`, { signal })).data,
  });
}

export function useSaveBatch(companyId: string, batchId: string) {
  const client = useQueryClient();
  return useMutation({
    onMutate: () => getSessionVersion(),
    mutationFn: async (change: BatchChange) => {
      const url = `${path(companyId)}/${batchId}/${change.action}`;
      return (change.action === 'preparation'
        ? await apiClient.patch<BatchView>(url, change.payload)
        : change.action === 'certificates' ? await apiClient.put<BatchView>(url, change.payload)
        : await apiClient.post<BatchView>(url)).data;
    },
    onSuccess: async (saved, _, session) => {
      if (session !== getSessionVersion()) return;
      const detail = [...key(companyId), 'detail', batchId];
      await client.cancelQueries({ queryKey: detail });
      if (session !== getSessionVersion()) return;
      client.setQueryData(detail, saved);
      client.setQueryData<BatchView[]>([...key(companyId), 'list'], (items) => items?.map((b) => b.id === saved.id ? saved : b));
      void client.invalidateQueries({ queryKey: [...key(companyId), 'list'] });
      void client.invalidateQueries({ predicate: (q) => q.queryKey[0] === 'company' && q.queryKey[1] === companyId
        && q.queryKey[2] === 'workspace' && q.queryKey.includes('batches') });
    },
    onError: (_, __, session) => {
      if (session === getSessionVersion()) void client.invalidateQueries({ queryKey: key(companyId) });
    },
  });
}

export function batchError(error: unknown) {
  const { status, detail } = parseApiError(error);
  if (status === 403) return 'Bạn không có quyền xem hoặc chuẩn bị lô hàng này.';
  if (status === 404) return 'Không tìm thấy lô, chu kỳ hoặc chứng nhận thuộc công ty này.';
  if (detail.includes('already allocated')) return 'Lô đã được phân bổ vào chuyến, không thể thay đổi chứng nhận.';
  if (detail.includes('Cancelled production')) return 'Chu kỳ sản xuất đã hủy không thể dùng cho lô.';
  if (detail.includes('integer quantity')) return 'Đơn vị tính này chỉ nhận số lượng nguyên.';
  if (detail.includes('within 100%..110% of requested quantity')) return 'Cần gắn chu kỳ hợp lệ và chuẩn bị từ 100% đến 110% số lượng đặt (dự phòng hao hụt tối đa +10%) trước khi chốt sẵn sàng.';
  if (detail.includes('Certificate revision')) return 'Chứng nhận phải là bản đã công bố, phê duyệt và đang còn hiệu lực.';
  if (status === 409) return 'Trạng thái lô đã thay đổi. Vui lòng kiểm tra dữ liệu mới.';
  if (status === 422) return 'Chu kỳ, số lượng hoặc chứng nhận không còn đủ điều kiện để chuẩn bị lô.';
  if (status === 429) return 'Bạn thao tác quá nhanh. Vui lòng thử lại sau.';
  return 'Chưa hoàn tất thao tác với lô hàng. Vui lòng kiểm tra kết nối và thử lại.';
}

export function useBatchOrder(companyId: string, orderId: string, workspaceIds: string[]) {
  return useQuery({
    queryKey: ['company', companyId, 'batch-orders', orderId, workspaceIds], enabled: !!companyId && !!orderId,
    retry: false, staleTime: 60_000,
    queryFn: async ({ signal }): Promise<BatchOrderSummary | null> => {
      for (const workspaceId of [...new Set(workspaceIds)]) {
        signal.throwIfAborted();
        try {
          return (await apiClient.get<BatchOrderSummary>(
            `/workspaces/${encodeURIComponent(workspaceId)}/supply-orders/${encodeURIComponent(orderId)}`, { signal })).data;
        } catch (error) {
          signal.throwIfAborted();
          if (![403, 404].includes(parseApiError(error).status)) throw error;
        }
      }
      return null;
    },
  });
}

export function useWorkspaceBatches(companyId: string, workspaceId: string) {
  return useQuery({
    queryKey: ['company', companyId, 'workspace', workspaceId, 'batches', 'list'],
    enabled: !!companyId && !!workspaceId, retry: false,
    queryFn: async ({ signal }) => {
      const items = new Map<string, BatchView>();
      for (let page = 0; page < 20; page++) {
        const params = new URLSearchParams({ page: String(page), size: '100' });
        const { data } = await apiClient.get<PageResponse<BatchView>>(
          `/workspaces/${workspaceId}/batches`, { signal, params });
        data.content.forEach((item) => items.set(item.id, item));
        if (page + 1 >= data.totalPages) return [...items.values()];
      }
      throw new Error('Chưa tải được đầy đủ danh sách lô của không gian.');
    },
  });
}

export function useWorkspaceBatch(companyId: string, workspaceId: string, batchId: string) {
  return useQuery({
    queryKey: ['company', companyId, 'workspace', workspaceId, 'batches', 'detail', batchId],
    enabled: !!companyId && !!workspaceId && !!batchId, retry: false,
    queryFn: async ({ signal }) => (await apiClient.get<BatchView>(
      `/workspaces/${workspaceId}/batches/${encodeURIComponent(batchId)}`, { signal })).data,
  });
}

