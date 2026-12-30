import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { apiClient } from '@core/api/client';
import { getSessionVersion } from '@core/api/tokens';
import type { PageResponse } from '@shared/types/common';
import type { CycleCreate, CycleUpdate, CycleView } from '../types';

const path = (companyId: string) => `/companies/${companyId}/production-cycles`;
const cycleKey = (companyId: string) => ['company', companyId, 'production-cycles'] as const;
const byStartDate = (a: CycleView, b: CycleView) => b.startedOn.localeCompare(a.startedOn) || a.id.localeCompare(b.id);

export function useProductionCycles(companyId: string) {
  return useQuery({
    queryKey: cycleKey(companyId),
    enabled: Boolean(companyId),
    retry: false,
    queryFn: async ({ signal }) => {
      // The list endpoint is the only read API, including for filters and direct detail links.
      const cycles = new Map<string, CycleView>();
      for (let page = 0; page < 20; page++) {
        const { data } = await apiClient.get<PageResponse<CycleView>>(path(companyId), {
          params: { page, size: 100, sort: 'id,asc' }, signal,
        });
        data.content.forEach((cycle) => cycles.set(cycle.id, cycle));
        if (page + 1 >= data.totalPages) return [...cycles.values()].sort(byStartDate);
      }
      throw new Error('Chưa thể tải đầy đủ danh sách chu kỳ sản xuất.');
    },
  });
}

type SaveCycle = { id: string; payload: CycleUpdate } | { id?: undefined; payload: CycleCreate };

export function useSaveCycle(companyId: string) {
  const client = useQueryClient();
  const queryKey = cycleKey(companyId);
  return useMutation({
    onMutate: () => getSessionVersion(),
    mutationFn: async ({ id, payload }: SaveCycle) => {
      const response = id
        ? await apiClient.patch<CycleView>(`${path(companyId)}/${id}`, payload)
        : await apiClient.post<CycleView>(path(companyId), payload);
      return response.data;
    },
    onSuccess: async (saved, _, version) => {
      if (version !== getSessionVersion()) return;
      await client.cancelQueries({ queryKey });
      if (version !== getSessionVersion()) return;
      client.setQueryData<CycleView[]>(queryKey, (items = []) =>
        [saved, ...items.filter((cycle) => cycle.id !== saved.id)].sort(byStartDate));
      void client.invalidateQueries({ queryKey });
    },
  });
}
