import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { apiClient } from '@core/api/client';
import { withIdempotencyKey } from '@core/api/idempotency';
import { getSessionVersion } from '@core/api/tokens';
import { parseApiError } from '@core/api/problem';
import type { PageResponse } from '@shared/types/common';
import type { AwardAction, OrderScope, SupplyAward } from '../types';

const root = (s: OrderScope) => ['company', s.companyId, 'workspace', s.workspaceId, 'supply-orders'] as const;
const path = (s: OrderScope, id: string) => `/workspaces/${s.workspaceId}/supply-orders/${id}`;

export function useSupplyAwards(scope: OrderScope, orderId: string, page: number) {
  return useQuery({
    queryKey: [...root(scope), 'detail', orderId, 'awards', page], retry: false,
    queryFn: async ({ signal }) => {
      const params = new URLSearchParams({ page: String(page), size: '10' });
      params.append('sort', 'selectedAt,desc');
      params.append('sort', 'id,desc');
      return (await apiClient.get<PageResponse<SupplyAward>>(`${path(scope, orderId)}/awards`, { signal, params })).data;
    },
  });
}

export function useAwardMutation(scope: OrderScope, orderId: string) {
  const client = useQueryClient();
  return useMutation({
    onMutate: () => getSessionVersion(),
    mutationFn: async (input: AwardAction) => {
      const url = path(scope, orderId) + (input.action === 'award' ? '/award' : `/awards/${input.id}/revoke`);
      return (await apiClient.post<SupplyAward>(url, input.payload, withIdempotencyKey(input.attemptKey))).data;
    },
    onSettled: (_, _error, _input, session) => {
      if (session !== getSessionVersion()) return;
      return Promise.all([
        client.invalidateQueries({ queryKey: root(scope) }),
        client.invalidateQueries({ predicate: (q) => q.queryKey[0] === 'company' && q.queryKey[1] === scope.companyId
          && q.queryKey.some((part) => typeof part === 'string' && part.includes('batches')) }),
      ]);
    },
  });
}

export function awardError(error: unknown) {
  const { status, detail } = parseApiError(error);
  if (status === 403) return 'Bạn không có quyền chọn hoặc thu hồi nhà cung cấp.';
  if (status === 404) return 'Không tìm thấy báo giá hoặc quyết định lựa chọn trong đơn này.';
  if (detail.includes('Batch is already')) return 'Không thể thu hồi vì lô đã được phân bổ vận chuyển, đang vận chuyển hoặc đã nhận.';
  if (detail.includes('Closed bidding requires')) return 'Không có báo giá khác để chọn lại. Hãy mở lại đấu thầu hoặc mời trực tiếp.';
  if (detail.includes('Close bidding')) return 'Hãy đóng phiên hoặc chờ hết hạn nhận giá trước khi chọn nhà cung cấp.';
  if (detail.includes('Only submitted')) return 'Báo giá này đã bị rút hoặc không còn đủ điều kiện để chọn.';
  if (detail.includes('Bid deadline')) return 'Hạn nhận giá mới phải ở trong tương lai.';
  if (detail.includes('Delivery deadline')) return 'Hạn giao hàng phải sau hạn nhận giá.';
  if (detail.includes('delivery deadline')) return 'Hãy cập nhật hạn giao hàng trong tương lai.';
  if (status === 409) return 'Kết quả lựa chọn hoặc báo giá đã thay đổi. Vui lòng kiểm tra dữ liệu mới.';
  if (status === 422) return 'Nhà cung cấp, sản phẩm hoặc phương án mở lại không còn đủ điều kiện.';
  if (status === 429) return 'Bạn thao tác quá nhanh. Vui lòng thử lại sau.';
  return 'Chưa xác nhận được kết quả. Vui lòng tải lại dữ liệu trước khi thử lại.';
}

