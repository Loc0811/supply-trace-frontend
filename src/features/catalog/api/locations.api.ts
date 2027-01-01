import { cleanQuery } from '@shared/utils/listQuery';
import type { ListQuery } from '@shared/utils/listQuery';
import type { PageResponse } from '@shared/types/common';
import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { apiClient } from '@core/api/client';
import { getSessionVersion } from '@core/api/tokens';
import { readPages } from './catalogPages';
import type { LocationCreate, LocationUpdate, LocationView, UnitView } from '../types';

const path = (companyId: string) => `/companies/${companyId}/locations`;
const locationKey = (companyId: string) => ['company', companyId, 'locations'] as const;

export function useUnits(enabled = true) {
  return useQuery({
    enabled,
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

export function useLocationPage(companyId: string, params: ListQuery) {
  return useQuery({ queryKey: [...locationKey(companyId), 'page', params], placeholderData: keepPreviousData, enabled: !!companyId, retry: false,
    queryFn: async ({ signal }) => (await apiClient.get<PageResponse<LocationView>>(path(companyId), { params: cleanQuery({ page: 0, size: 10, ...params }), signal })).data,
  });
}
