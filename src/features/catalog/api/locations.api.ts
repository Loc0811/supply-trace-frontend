import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { apiClient } from '@core/api/client';
import { getSessionVersion } from '@core/api/tokens';
import type { PageResponse } from '@shared/types/common';
import type { LocationCreate, LocationUpdate, LocationView, UnitView } from '../types';

const path = (companyId: string) => `/companies/${companyId}/locations`;
const locationKey = (companyId: string) => ['company', companyId, 'locations'] as const;

// Neither endpoint supports server-side search. Read all pages before filtering.
async function readPages<T extends { id: string }>(url: string, signal: AbortSignal): Promise<T[]> {
  const items = new Map<string, T>();
  for (let page = 0; page < 20; page++) {
    const { data } = await apiClient.get<PageResponse<T>>(url, { params: { page, size: 100 }, signal });
    data.content.forEach((item) => items.set(item.id, item));
    if (page + 1 >= data.totalPages) return [...items.values()];
  }
  throw new Error('Chưa thể tải đầy đủ danh mục.');
}

export function useUnits() {
  return useQuery({
    queryKey: ['catalog', 'units'],
    queryFn: ({ signal }) => readPages<UnitView>('/units', signal),
    staleTime: 300_000,
  });
}

export function useLocations(companyId: string) {
  return useQuery({
    queryKey: locationKey(companyId),
    queryFn: ({ signal }) => readPages<LocationView>(path(companyId), signal),
    enabled: Boolean(companyId),
  });
}

type SaveLocation = { id: string; payload: LocationUpdate } | { id?: undefined; payload: LocationCreate };

export function useSaveLocation(companyId: string) {
  const client = useQueryClient();
  const queryKey = locationKey(companyId);
  return useMutation({
    mutationFn: async ({ id, payload }: SaveLocation) => {
      const version = getSessionVersion();
      const { data } = id
        ? await apiClient.patch<LocationView>(`${path(companyId)}/${id}`, payload)
        : await apiClient.post<LocationView>(path(companyId), payload);
      if (version !== getSessionVersion()) return;
      await client.cancelQueries({ queryKey });
      if (version !== getSessionVersion()) return;
      client.setQueryData<LocationView[]>(queryKey, (items = []) =>
        id ? items.map((item) => item.id === id ? data : item) : [data, ...items]);
      void client.invalidateQueries({ queryKey });
      return data;
    },
  });
}
