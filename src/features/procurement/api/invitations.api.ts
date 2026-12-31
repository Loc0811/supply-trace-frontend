import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { apiClient } from '@core/api/client';
import { withIdempotencyKey } from '@core/api/idempotency';
import { getSessionVersion } from '@core/api/tokens';
import { parseApiError } from '@core/api/problem';
import type { PageResponse } from '@shared/types/common';
import type { InvitationAction, OrderScope, SupplyAward, SupplyCandidate, SupplyInvitation } from '../types';

const key = (s: OrderScope, id: string) => ['company', s.companyId, 'workspace', s.workspaceId, 'supply-orders', 'detail', id] as const;
const path = (s: OrderScope, id: string) => `/workspaces/${s.workspaceId}/supply-orders/${id}`;

export function useInvitations(scope: OrderScope, orderId: string, page: number) {
  return useQuery({
    queryKey: [...key(scope, orderId), 'invitations', page],
    retry: false,
    queryFn: async ({ signal }) => {
      const params = new URLSearchParams({ page: String(page), size: '10' });
      params.append('sort', 'createdAt,desc');
      params.append('sort', 'id,desc');
      return (await apiClient.get<PageResponse<SupplyInvitation>>(
        `${path(scope, orderId)}/invitations`, { signal, params })).data;
    },
  });
}

export function useSupplyCandidates(scope: OrderScope, enabled: boolean) {
  return useQuery({
    queryKey: ['company', scope.companyId, 'workspace', scope.workspaceId, 'product-mappings', 'supply-candidates'],
    enabled, retry: false,
    queryFn: async ({ signal }) => {
      const items = new Map<string, SupplyCandidate>();
      for (let page = 0; page < 20; page++) {
        const { data } = await apiClient.get<PageResponse<SupplyCandidate>>(
          `/workspaces/${scope.workspaceId}/product-mappings`, { signal, params: { page, size: 100 } });
        for (const item of data.content) items.set(item.id, item);
        if (page + 1 >= data.totalPages) return [...items.values()];
      }
      throw new Error('Chưa tải được đầy đủ liên kết sản phẩm.');
    },
  });
}

export function useInvitationMutation(scope: OrderScope, orderId: string) {
  const client = useQueryClient();
  return useMutation({
    onMutate: () => getSessionVersion(),
    mutationFn: async (input: InvitationAction): Promise<SupplyInvitation | SupplyAward> => {
      const base = `${path(scope, orderId)}/invitations`;
      if (input.action === 'invite') return (await apiClient.post<SupplyInvitation>(
        base, input.payload, withIdempotencyKey(input.attemptKey))).data;
      const config = input.action === 'accept' ? withIdempotencyKey(input.attemptKey) : undefined;
      return (await apiClient.post<SupplyInvitation | SupplyAward>(`${base}/${input.id}/${input.action}`, undefined, config)).data;
    },
    onSettled: (data, error, input, session) => {
      if (session !== getSessionVersion()) return;
      if (data && input.action === 'accept' && 'batchId' in data) {
        client.setQueryData([...key(scope, orderId), 'accepted-award'], data);
      }
      if (data || error && [403, 404, 409, 422].includes(parseApiError(error).status)) {
        void client.invalidateQueries({ queryKey: ['company', scope.companyId, 'workspace', scope.workspaceId, 'supply-orders'] });
        if (input.action === 'accept') void client.invalidateQueries({ queryKey: ['company', scope.companyId, 'batches'] });
      }
    },
  });
}

export function useAcceptedInvitationAward(scope: OrderScope, orderId: string, enabled: boolean) {
  return useQuery({
    queryKey: [...key(scope, orderId), 'accepted-award'],
    enabled, retry: false,
    queryFn: async ({ signal }) => {
      for (let page = 0; page < 20; page++) {
        const { data } = await apiClient.get<PageResponse<SupplyAward>>(
          `${path(scope, orderId)}/awards`, { signal, params: { page, size: 100 } });
        const active = data.content.find((award) => award.status === 'ACTIVE' && award.invitationId);
        if (active) return active;
        if (page + 1 >= data.totalPages) return null;
      }
      throw new Error('Chưa tải được đầy đủ kết quả lời mời.');
    },
  });
}

export function invitationError(error: unknown) {
  const { status, detail } = parseApiError(error);
  if (status === 403) return 'Bạn không có quyền thực hiện thao tác với lời mời này.';
  if (status === 404) return 'Không tìm thấy đơn, lời mời hoặc sản phẩm liên kết.';
  if (detail.includes('pending invitation')) return 'Đơn đã có lời mời đang chờ. Hãy hủy hoặc chờ nhà cung cấp phản hồi.';
  if (detail.includes('expired')) return 'Lời mời đã hết hạn. Vui lòng tải lại danh sách.';
  if (detail.includes('expiry')) return 'Hạn phản hồi phải ở trong tương lai.';
  if (status === 409) return 'Trạng thái đơn hoặc lời mời đã thay đổi. Vui lòng kiểm tra lại.';
  if (status === 422) return 'Nhà cung cấp hoặc liên kết sản phẩm không còn đủ điều kiện. Vui lòng kiểm tra lại.';
  if (status === 429) return 'Bạn thao tác quá nhanh. Vui lòng thử lại sau.';
  return 'Không thể xử lý lời mời. Vui lòng kiểm tra kết nối và thử lại.';
}

