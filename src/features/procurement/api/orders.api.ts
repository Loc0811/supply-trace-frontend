import { useEffect } from 'react';
import { useInfiniteQuery, useQuery } from '@tanstack/react-query';
import { apiClient } from '@core/api/client';
import { parseApiError } from '@core/api/problem';
import { useUiStore } from '@core/ui/ui.store';
import { useProducts, useUnits, workspaceProducts } from '@features/catalog';
import type { PageResponse } from '@shared/types/common';
import type { OrderProduct, OrderScope, SupplyOrder } from '../types';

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
