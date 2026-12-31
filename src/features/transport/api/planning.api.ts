import { useQuery } from '@tanstack/react-query';
import { apiClient } from '@core/api/client';
import type { PageResponse } from '@shared/types/common';
import { tripKey } from './trips.api';
import type { TripScope, TripPickupOption, TripDeliveryOption } from '../types';

async function readOptions<T>(path: string, key: (item: T) => string, signal: AbortSignal) {
  const rows = new Map<string, T>();
  for (let page = 0; page < 20; page++) {
    const { data } = await apiClient.get<PageResponse<T>>(path, { signal, params: { page, size: 100 } });
    data.content.forEach((item) => rows.set(key(item), item));
    if (page + 1 >= data.totalPages) return [...rows.values()];
  }
  throw new Error('Chưa tải đầy đủ dữ liệu tổ chức chuyến.');
}
export function useTripPickupOptions(scope: TripScope) {
  return useQuery({ queryKey: [...tripKey(scope), 'pickup-options'], enabled: scope.kind === 'ops', retry: false,
    queryFn: ({ signal }) => readOptions<TripPickupOption>('/trips/pickup-options', (o) => o.companyId, signal) });
}
export function useTripDeliveryOptions(scope: TripScope, id: string, enabled: boolean) {
  return useQuery({ queryKey: [...tripKey(scope), 'detail', id, 'delivery-options'], enabled: scope.kind === 'ops' && enabled, retry: false,
    queryFn: ({ signal }) => readOptions<TripDeliveryOption>(`/trips/${id}/delivery-options`, (o) => o.workspaceId, signal) });
}
