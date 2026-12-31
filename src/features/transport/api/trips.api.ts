import { useEffect } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { apiClient } from '@core/api/client';
import { ApiError, parseApiError } from '@core/api/problem';
import { withIdempotencyKey } from '@core/api/idempotency';
import { getSessionVersion } from '@core/api/tokens';
import { useUiStore } from '@core/ui/ui.store';
import type { PageResponse } from '@shared/types/common';
import type { TripCommand, TripEvent, TripScope, TripSummary, TripView } from '../types';

export const tripKey = (s: TripScope) => ['company', s.companyId, 'transport', s.kind,
  s.kind === 'workspace' ? s.workspaceId : '', 'trips'] as const;
export const tripPath = (s: TripScope) => s.kind === 'workspace' ? `/workspaces/${s.workspaceId}/trips` : '/trips';
export function useTrips(scope: TripScope) {
  return useQuery({
    queryKey: [...tripKey(scope), 'list'], retry: false,
    queryFn: async ({ signal }) => {
      const items = new Map<string, TripSummary>();
      for (let page = 0; page < 20; page++) {
        const { data } = await apiClient.get<PageResponse<TripSummary>>(tripPath(scope), { signal, params: { page, size: 100 } });
        data.content.forEach((t) => items.set(t.id, t));
        if (page + 1 >= data.totalPages) return [...items.values()];
      }
      throw new Error('Chưa tải được đầy đủ danh sách chuyến.');
    },
  });
}
export function useTrip(scope: TripScope, id: string) {
  return useQuery({
    queryKey: [...tripKey(scope), 'detail', id], enabled: !!id, retry: false,
    queryFn: async ({ signal }) => (await apiClient.get<TripView>(`${tripPath(scope)}/${encodeURIComponent(id)}`, { signal })).data,
  });
}
export function useTripEvents(scope: TripScope, id: string, page: number, enabled = true) {
  return useQuery({
    queryKey: [...tripKey(scope), 'detail', id, 'events', page], enabled: !!id && enabled, retry: false,
    queryFn: async ({ signal }) => (await apiClient.get<PageResponse<TripEvent>>(
      `${tripPath(scope)}/${encodeURIComponent(id)}/events`, { signal, params: { page, size: 10 } })).data,
  });
}
export function tripError(error: unknown) {
  const { status } = parseApiError(error);
  return status === 403 ? 'Bạn không có quyền thực hiện thao tác hoặc xem dữ liệu chuyến này.'
    : status === 404 ? 'Không tìm thấy chuyến hoặc dữ liệu trong phạm vi hiện tại.'
    : status === 409 ? 'Trạng thái chuyến đã thay đổi. Vui lòng kiểm tra dữ liệu mới.'
    : status === 429 ? 'Bạn thao tác quá nhanh. Vui lòng thử lại sau.'
    : 'Chưa hoàn tất thao tác với chuyến. Vui lòng kiểm tra kết nối và thử lại.';
}
export function useTripError(error: unknown) {
  useEffect(() => { if (error) useUiStore.getState().toastError(tripError(error)); }, [error]);
}

export function useTripCommand<T = unknown>(scope: TripScope) {
  const client = useQueryClient();
  return useMutation({
    mutationKey: tripKey(scope),
    onMutate: () => getSessionVersion(),
    mutationFn: async (command: TripCommand): Promise<T> => {
      if (scope.kind !== 'ops') throw new ApiError({ status: 403, detail: 'Workspace view is read-only.' });
      const url = '/trips' + (command.id ? '/' + encodeURIComponent(command.id) : '') + (command.suffix ? '/' + command.suffix : '');
      const config = command.attemptKey ? withIdempotencyKey(command.attemptKey) : undefined;
      return (command.method === 'DELETE' ? await apiClient.delete<T>(url, config)
        : command.method === 'PUT' ? await apiClient.put<T>(url, command.payload, config)
        : await apiClient.post<T>(url, command.payload, config)).data;
    },
    onSuccess: (data, command, session) => {
      if (session !== getSessionVersion()) return;
      if (command.id && command.suffix === 'lock-manifest') client.setQueryData([...tripKey(scope), 'detail', command.id], data);
      if (command.successMessage) useUiStore.getState().toastSuccess(command.successMessage);
    },
    onSettled: (_, __, ___, session) => {
      if (session !== getSessionVersion()) return;
      return Promise.all([
        client.invalidateQueries({ queryKey: ['company', scope.companyId, 'transport'] }),
        client.invalidateQueries({ predicate: (q) => q.queryKey[0] === 'company' && q.queryKey[1] === scope.companyId
          && q.queryKey.some((k) => typeof k === 'string' && k.includes('batches')) }),
      ]);
    },
  });
}

export function useTripStopOrder(scope: TripScope, id: string) {
  const client = useQueryClient(), detailKey = [...tripKey(scope), 'detail', id];
  return useMutation({
    mutationKey: [...tripKey(scope), 'stop-order'],
    mutationFn: async ({ stopIds, session }: { stopIds: string[]; session: number }) => {
      if (session !== getSessionVersion()) throw new Error('Phiên làm việc đã thay đổi.');
      if (scope.kind !== 'ops') throw new ApiError({ status: 403, detail: 'Workspace view is read-only.' });
      return (await apiClient.put<TripView>(`/trips/${encodeURIComponent(id)}/stops/order`, { stopIds })).data;
    },
    onMutate: async ({ stopIds, session }) => {
      await client.cancelQueries({ queryKey: detailKey });
      if (session !== getSessionVersion()) throw new Error('Phiên làm việc đã thay đổi.');
      const previous = client.getQueryData<TripView>(detailKey);
      if (!previous || previous.status !== 'DRAFT' || previous.organizerCompanyId !== scope.companyId
        || stopIds.length !== previous.stops.length || new Set(stopIds).size !== stopIds.length
        || stopIds.some((stopId) => !previous.stops.some((s) => s.id === stopId))) {
        throw new ApiError({ status: 409, detail: 'Stop list changed; reload and reorder again.' });
      }
      client.setQueryData<TripView>(detailKey, { ...previous, stops: stopIds.map((stopId, index) => ({ ...previous.stops.find((s) => s.id === stopId)!, sequenceNumber: index + 1 })) });
      return { previous };
    },
    onSuccess: (data, { session }) => { if (session === getSessionVersion()) client.setQueryData(detailKey, data); },
    onError: (error, { session }, context) => {
      if (session !== getSessionVersion()) return;
      if (context?.previous) client.setQueryData(detailKey, context.previous);
      useUiStore.getState().toastError(tripError(error));
    },
    onSettled: (_, __, { session }) => {
      if (session === getSessionVersion()) return client.invalidateQueries({ queryKey: ['company', scope.companyId, 'transport'] });
    },
  });
}
