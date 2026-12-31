import { useEffect } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { apiClient } from '@core/api/client';
import { withIdempotencyKey } from '@core/api/idempotency';
import { getSessionVersion } from '@core/api/tokens';
import { parseApiError } from '@core/api/problem';
import { useUiStore } from '@core/ui/ui.store';
import type { PageResponse } from '@shared/types/common';
import type { ReceivingScope, ReceiptView, ReceiptInput, InventoryEntry, InventorySummary } from '../types';

export const receivingKey = (s: ReceivingScope) => ['company', s.companyId, 'workspace', s.workspaceId, 'receiving'] as const;
export function quantityMilli(value: string | number | null) {
  const match = /^(\d{1,15})(?:[.,](\d{1,3}))?$/.exec(String(value).trim());
  return match ? BigInt(match[1]) * 1000n + BigInt((match[2] ?? '').padEnd(3, '0')) : null;
}
export function receivingError(e: unknown) {
  const { status } = parseApiError(e);
  return status === 403 ? 'Bạn không có quyền xác nhận hoặc xem nhận hàng trong không gian này.' : status === 409 ? 'Lô đã được nhận hoặc phân bổ chuyến đã thay đổi. Vui lòng kiểm tra dữ liệu mới.' : status === 422 ? 'Kiểm tra lô đang giao, số lượng không vượt lượng chuẩn bị và ảnh POD đã xác minh thuộc công ty nhận.' : status === 404 ? 'Không tìm thấy dữ liệu trong không gian này.' : status === 429 ? 'Bạn thao tác quá nhanh. Vui lòng thử lại sau.' : 'Chưa hoàn tất thao tác nhận hàng. Vui lòng thử lại.';
}
export function useConfirmReceipt(scope: ReceivingScope) {
  const client = useQueryClient();
  return useMutation({ onMutate: () => getSessionVersion(),
    mutationFn: async ({ batchId, payload, key }: { batchId: string; payload: ReceiptInput; key: string }) => (await apiClient.post<ReceiptView>(`/workspaces/${scope.workspaceId}/batches/${batchId}/receipt`, payload, withIdempotencyKey(key))).data,
    onSettled: (_, __, ___, session) => {
      if (session !== getSessionVersion()) return;
      return Promise.all([
        client.invalidateQueries({ queryKey: receivingKey(scope) }),
        client.invalidateQueries({ predicate: (q) => q.queryKey[0] === 'company' && q.queryKey[1] === scope.companyId && (q.queryKey.includes('transport') || q.queryKey.some((k) => typeof k === 'string' && k.includes('batches')) || q.queryKey.includes('supply-orders')) }),
      ]);
    },
  });
}
export function useReceivingError(error: unknown) {
  useEffect(() => { if (error) useUiStore.getState().toastError(receivingError(error)); }, [error]);
}
export function useReceipts(scope: ReceivingScope, page: number) {
  return useQuery({ queryKey: [...receivingKey(scope), 'receipts', page], retry: false,
    queryFn: async ({ signal }) => (await apiClient.get<PageResponse<ReceiptView>>(`/workspaces/${scope.workspaceId}/receipts`, { signal, params: { page, size: 10, sort: ['receivedAt,desc', 'id,desc'] }, paramsSerializer: { indexes: null } })).data });
}
export function useReceipt(scope: ReceivingScope, id: string) {
  return useQuery({ queryKey: [...receivingKey(scope), 'receipt', id], enabled: !!id, retry: false,
    queryFn: async ({ signal }) => (await apiClient.get<ReceiptView>(`/workspaces/${scope.workspaceId}/receipts/${id}`, { signal })).data });
}
export function useInventorySummary(scope: ReceivingScope) {
  return useQuery({ queryKey: [...receivingKey(scope), 'inventory', 'summary'], retry: false,
    queryFn: async ({ signal }) => (await apiClient.get<InventorySummary>(`/workspaces/${scope.workspaceId}/inventory/summary`, { signal })).data });
}
export function useInventoryEntries(scope: ReceivingScope) {
  return useQuery({ queryKey: [...receivingKey(scope), 'inventory', 'entries'], retry: false,
    queryFn: async ({ signal }) => {
      const rows = new Map<string, InventoryEntry>();
      for (let page = 0; page < 20; page++) {
        const { data } = await apiClient.get<PageResponse<InventoryEntry>>(`/workspaces/${scope.workspaceId}/inventory/entries`, { signal, params: { page, size: 100, sort: ['recordedAt,desc', 'id,desc'] }, paramsSerializer: { indexes: null } });
        data.content.forEach((entry) => rows.set(entry.id, entry));
        if (page + 1 >= data.totalPages) return [...rows.values()].sort((a, b) => b.recordedAt.localeCompare(a.recordedAt) || b.id.localeCompare(a.id));
      }
      throw new Error('Chưa tải đầy đủ sổ nhập kho.');
    },
  });
}
