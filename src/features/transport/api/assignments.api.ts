import { useQuery } from '@tanstack/react-query';
import { apiClient } from '@core/api/client';
import { companyApi } from '@features/company';
import { tripKey } from './trips.api';
import type { TripScope, TripAssignment } from '../types';

export function useTripAssignments(scope: TripScope, id: string, enabled = true) {
  return useQuery({ queryKey: [...tripKey(scope), 'detail', id, 'assignments'], enabled: scope.kind === 'ops' && enabled, retry: false,
    queryFn: async ({ signal }) => (await apiClient.get<TripAssignment[]>(`/trips/${id}/assignments`, { signal })).data });
}
export function useDispatchMembers(companyId: string) {
  return useQuery({ queryKey: ['company', companyId, 'transport', 'dispatch-members'], retry: false,
    queryFn: async ({ signal }) => {
      const members = new Map<string, { id: string; full_name: string; email: string; status: string }>();
      for (let page = 0; page < 20; page++) {
        const data = await companyApi.members(companyId, page, signal, 100);
        data.content.forEach((m) => members.set(m.id, m));
        if (page + 1 >= data.totalPages) return [...members.values()];
      }
      throw new Error('Chưa tải đầy đủ nhân sự công ty.');
    },
  });
}
