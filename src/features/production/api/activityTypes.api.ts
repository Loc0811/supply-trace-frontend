import { apiClient } from '@core/api/client';
import { getSessionVersion } from '@core/api/tokens';
import type { PageResponse } from '@shared/types/common';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { ActivityType, ActivityTypeVersion } from '../types';

const path = (companyId: string) => `/companies/${companyId}/activity-types`;
const typesKey = (companyId: string) => ['company', companyId, 'activity-types'] as const;
const versionsKey = (companyId: string, typeId: string) => [...typesKey(companyId), typeId, 'versions'] as const;

export function useActivityTypes(companyId: string) {
  return useQuery({
    queryKey: typesKey(companyId),
    retry: false,
    queryFn: async ({ signal }) => {
      const types = new Map<string, ActivityType>();
      for (let page = 0; page < 20; page++) {
        const { data } = await apiClient.get<PageResponse<ActivityType>>(path(companyId), {
          params: { page, size: 100 }, signal,
        });
        data.content.forEach((item) => types.set(item.id, item));
        if (page + 1 >= data.totalPages) return [...types.values()];
      }
      throw new Error('Chưa thể tải đầy đủ các loại hoạt động.');
    },
  });
}

// Page zero is the current schema. Older schemas are fetched only when viewing history.
export function useActivityVersion(companyId: string, typeId: string, page = 0) {
  return useQuery({
    queryKey: [...versionsKey(companyId, typeId), page],
    enabled: !!typeId,
    retry: false,
    queryFn: async ({ signal }) => {
      const { data } = await apiClient.get<PageResponse<ActivityTypeVersion>>(
        `${path(companyId)}/${typeId}/versions`,
        { params: { page, size: 1 }, signal },
      );
      return data;
    },
  });
}

export function useActivityVersions(companyId: string, typeId: string, page: number) {
  return useQuery({
    queryKey: [...versionsKey(companyId, typeId), 'history', page],
    enabled: !!typeId,
    retry: false,
    queryFn: async ({ signal }) => (await apiClient.get<PageResponse<ActivityTypeVersion>>(
      `${path(companyId)}/${typeId}/versions`, { params: { page, size: 10 }, signal },
    )).data,
  });
}

type TypeChange =
  | { id?: undefined; payload: Pick<ActivityType, 'code' | 'name'> }
  | { id: string; payload: Partial<Pick<ActivityType, 'name' | 'status'>> };

export function useSaveActivityType(companyId: string) {
  const client = useQueryClient();
  const filter = { queryKey: typesKey(companyId), exact: true };
  return useMutation({
    onMutate: () => getSessionVersion(),
    mutationFn: async ({ id, payload }: TypeChange) => {
      const response = id
        ? await apiClient.patch<ActivityType>(`${path(companyId)}/${id}`, payload)
        : await apiClient.post<ActivityType>(path(companyId), payload);
      return response.data;
    },
    onSuccess: async (saved, _, session) => {
      if (session !== getSessionVersion()) return;
      await client.cancelQueries(filter);
      if (session !== getSessionVersion()) return;
      client.setQueryData<ActivityType[]>(filter.queryKey, (types = []) =>
        types.some((type) => type.id === saved.id)
          ? types.map((type) => type.id === saved.id ? saved : type)
          : [...types, saved]);
      void client.invalidateQueries(filter);
    },
  });
}

export function useCreateActivityVersion(companyId: string) {
  const client = useQueryClient();
  return useMutation({
    onMutate: () => getSessionVersion(),
    mutationFn: async ({ typeId, fieldSchema }: { typeId: string; fieldSchema: ActivityTypeVersion['fieldSchema'] }) => {
      const { data } = await apiClient.post<ActivityTypeVersion>(`${path(companyId)}/${typeId}/versions`, { fieldSchema });
      return data;
    },
    onSuccess: async (saved, _, session) => {
      if (session !== getSessionVersion()) return;
      const queryKey = versionsKey(companyId, saved.activityTypeId);
      await client.cancelQueries({ queryKey });
      if (session !== getSessionVersion()) return;
      client.setQueryData<PageResponse<ActivityTypeVersion>>([...queryKey, 0], {
        content: [saved], page: 0, size: 1, totalElements: saved.versionNumber, totalPages: saved.versionNumber,
      });
      void client.invalidateQueries({ queryKey });
    },
  });
}
