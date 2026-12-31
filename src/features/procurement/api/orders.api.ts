import { useEffect } from 'react';
import { useInfiniteQuery, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { apiClient } from '@core/api/client';
import { withIdempotencyKey } from '@core/api/idempotency';
import { getSessionVersion } from '@core/api/tokens';
import { parseApiError } from '@core/api/problem';
import { useUiStore } from '@core/ui/ui.store';
import { useProducts, useUnits, workspaceProducts } from '@features/catalog';
import type { PageResponse } from '@shared/types/common';
import type { OrderAction, OrderProduct, OrderScope, SupplyOrder } from '../types';

const path = (scope: OrderScope) => `/workspaces/${scope.workspaceId}/supply-orders`;
const orderKey = ({ companyId, workspaceId }: OrderScope) =>
  ['company', companyId, 'workspace', workspaceId, 'supply-orders'] as const;

export function useSupplyOrders(scope: OrderScope) {
  const query = useInfiniteQuery({
    queryKey: [...orderKey(scope), 'list'],
    initialPageParam: 0,
    retry: false,
    queryFn: async ({ pageParam, signal }) => {
      const params = new URLSearchParams({ page: String(pageParam), size: '100' });
      params.append('sort', 'created_at,desc');
      params.append('sort', 'id,desc');
      return (await apiClient.get<PageResponse<SupplyOrder>>(path(scope), { params, signal })).data;
    },
    getNextPageParam: (last) => last.page + 1 < last.totalPages ? last.page + 1 : undefined,
  });

  // The API has no search or status counts. Bound automatic reads and keep later pages accessible.
  const { data, hasNextPage, isFetching, isError, fetchNextPage } = query;
  useEffect(() => {
    if (hasNextPage && !isFetching && !isError && data && data.pages.length < 20) void fetchNextPage();
  }, [data, hasNextPage, isFetching, isError, fetchNextPage]);

  return query;
}

export function useSupplyOrder(scope: OrderScope, orderId: string) {
  return useQuery({
    queryKey: [...orderKey(scope), 'detail', orderId],
    retry: false,
    staleTime: 0,
    queryFn: async ({ signal }) =>
      (await apiClient.get<SupplyOrder>(`${path(scope)}/${encodeURIComponent(orderId)}`, { signal })).data,
  });
}

export function useOrderMutation(scope: OrderScope) {
  const client = useQueryClient();
  const key = orderKey(scope);
  return useMutation({
    onMutate: () => getSessionVersion(),
    mutationFn: async (input: OrderAction) => {
      const base = path(scope);
      if (input.action === 'create') {
        return (await apiClient.post<SupplyOrder>(base, input.payload, withIdempotencyKey(input.attemptKey))).data;
      }
      const url = `${base}/${encodeURIComponent(input.id)}`;
      if (input.action === 'update') return (await apiClient.patch<SupplyOrder>(url, input.payload)).data;
      const body = input.action === 'switch-to-bidding' ? input.payload : undefined;
      return (await apiClient.post<SupplyOrder>(`${url}/${input.action}`, body)).data;
    },
    onSuccess: async (order, _, session) => {
      if (session !== getSessionVersion()) return;
      const detail = [...key, 'detail', order.id];
      await client.cancelQueries({ queryKey: detail });
      if (session !== getSessionVersion()) return;
      client.setQueryData(detail, order);
      void client.invalidateQueries({ queryKey: detail, predicate: (query) => query.queryKey.length > detail.length });
      void client.invalidateQueries({ queryKey: [...key, 'list'] });
    },
    onError: (error, input, session) => {
      if (session !== getSessionVersion()) return;
      const { status } = parseApiError(error);
      if (input.action !== 'create' && [404, 409, 422].includes(status)) {
        void client.invalidateQueries({ queryKey: key });
      }
    },
  });
}

export function orderErrorMessage(error: unknown) {
  const { status, detail } = parseApiError(error);
  if (status === 403) return 'Bạn không có quyền quản lý đơn cung cấp trong không gian này.';
  if (status === 404) return 'Không tìm thấy đơn cung cấp hoặc sản phẩm đã chọn.';
  if (status === 429) return 'Bạn thao tác quá nhanh. Vui lòng thử lại sau.';
  if (detail.includes('pending invitation')) return 'Hãy hủy hoặc chờ phản hồi lời mời trực tiếp trước khi chuyển sang đấu thầu.';
  if (detail.includes('Batch is already')) return 'Không thể hủy đơn vì lô hàng đã được điều phối, vận chuyển hoặc nhận.';
  if (detail.includes('Bid deadline')) return 'Hạn nhận báo giá đã qua. Hãy sửa thời hạn trước khi đăng đơn.';
  if (detail.includes('delivery deadline')) return 'Hạn giao hàng đã qua. Hãy cập nhật thời hạn.';
  if (detail.includes('Delivery deadline')) return 'Hạn giao hàng phải sau hạn nhận báo giá.';
  if (detail.includes('integer quantity')) return 'Đơn vị này yêu cầu số lượng nguyên.';
  if (status === 409) return 'Dữ liệu đơn đã thay đổi hoặc bị trùng. Vui lòng kiểm tra lại.';
  if (status === 422 || status === 400) return 'Vui lòng kiểm tra sản phẩm, số lượng và thời hạn của đơn.';
  return 'Không thể hoàn tất thao tác. Vui lòng kiểm tra kết nối và thử lại.';
}

export function useOrderProduct(scope: OrderScope, orders: SupplyOrder[]) {
  // Unpublished orders have an empty snapshot. Never replace published data with today's catalog.
  const needsCatalog = orders.some((order) => !order.publishedAt && !order.productSnapshot.name);
  const products = useProducts(workspaceProducts(scope.companyId, scope.workspaceId), null, needsCatalog);
  const units = useUnits(needsCatalog);
  const byId = new Map(products.data?.items.map((item) => [item.id, item]));
  const codes = new Map(units.data?.map((unit) => [unit.id, unit.code]));

  return (order: SupplyOrder): OrderProduct => {
    if (order.publishedAt || order.productSnapshot.name) return order.productSnapshot;
    const item = byId.get(order.workspaceProductId);
    return { code: item?.code, name: item?.name, specification: item?.specification, unitCode: codes.get(order.unitId) };
  };
}

export function useOrderError(error: unknown, detail = false) {
  const status = error ? parseApiError(error).status : 0;
  const message = status === 403 ? 'Bạn không có quyền xem đơn cung cấp này.'
    : status === 404 ? 'Không tìm thấy đơn cung cấp hoặc không gian làm việc.'
    : status === 429 ? 'Quá nhiều yêu cầu. Vui lòng thử lại sau.'
    : detail ? 'Không tải được chi tiết đơn cung cấp.' : 'Không tải được danh sách đơn cung cấp.';
  useEffect(() => {
    if (error) useUiStore.getState().toastError(message);
  }, [error, message]);
  return { message: error ? message : undefined, canRetry: status !== 403 && status !== 404 };
}
