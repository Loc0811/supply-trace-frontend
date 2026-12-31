import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { apiClient } from '@core/api/client';
import { getSessionVersion } from '@core/api/tokens';
import { parseApiError } from '@core/api/problem';
import type { PageResponse } from '@shared/types/common';
import type { BidAction, OrderScope, SupplyBid, SupplyOrder } from '../types';

const key = (s: OrderScope) => ['company', s.companyId, 'workspace', s.workspaceId, 'supply-orders'] as const;
const path = (s: OrderScope, id: string) => `/workspaces/${s.workspaceId}/supply-orders/${id}`;

export function useSupplyBids(scope: OrderScope, orderId: string, page: number, enabled = true) {
  return useQuery({
    queryKey: [...key(scope), 'detail', orderId, 'bids', page], retry: false, enabled,
    queryFn: async ({ signal }) => {
      const params = new URLSearchParams({ page: String(page), size: '10' });
      params.append('sort', 'createdAt,desc');
      params.append('sort', 'id,desc');
      return (await apiClient.get<PageResponse<SupplyBid>>(`${path(scope, orderId)}/bids`, { signal, params })).data;
    },
  });
}

export function useBidMutation(scope: OrderScope, orderId: string) {
  const client = useQueryClient();
  return useMutation({
    onMutate: () => getSessionVersion(),
    mutationFn: async (input: BidAction): Promise<SupplyBid | SupplyOrder> => {
      const base = path(scope, orderId);
      const suffix = input.action === 'submit' ? 'bids' : input.action === 'withdraw' ? 'bids/withdraw' : input.action;
      return (await apiClient.post<SupplyBid | SupplyOrder>(
        `${base}/${suffix}`, 'payload' in input ? input.payload : undefined)).data;
    },
    onSettled: (_, _error, _input, session) => {
      if (session === getSessionVersion()) return client.invalidateQueries({ queryKey: key(scope) });
    },
  });
}

export function bidError(error: unknown) {
  const { status, detail } = parseApiError(error);
  if (status === 403) return 'Bạn không có quyền thực hiện thao tác đấu thầu này.';
  if (status === 404) return 'Không tìm thấy đơn, báo giá hoặc sản phẩm cung cấp.';
  if (detail.includes('original supplier product')) return 'Các lần báo giá phải sử dụng cùng sản phẩm nguồn ban đầu.';
  if (detail.includes('Workspace owner')) return 'Công ty chủ không gian cần dùng luồng cung cấp trực tiếp nội bộ.';
  if (detail.includes('database deadline') || detail.includes('Only open bidding')) return 'Phiên thầu đã đóng hoặc hết hạn nhận giá.';
  if (detail.includes('Bid deadline')) return 'Hạn nhận giá mới phải ở trong tương lai.';
  if (detail.includes('Delivery deadline')) return 'Hạn giao hàng phải sau hạn nhận giá mới.';
  if (detail.includes('delivery deadline')) return 'Hãy cập nhật hạn giao hàng trong tương lai.';
  if (status === 409) return 'Trạng thái phiên thầu hoặc báo giá đã thay đổi. Vui lòng kiểm tra dữ liệu mới.';
  if (status === 422) return 'Kiểm tra thời hạn phiên thầu và liên kết sản phẩm đang hoạt động.';
  if (status === 429) return 'Bạn thao tác quá nhanh. Vui lòng thử lại sau.';
  return 'Chưa xác nhận được kết quả thao tác. Vui lòng tải lại dữ liệu trước khi gửi lại.';
}

