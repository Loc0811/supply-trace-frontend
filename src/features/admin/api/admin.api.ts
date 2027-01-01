import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { apiClient } from '@core/api/client';
import { cleanQuery } from '@shared/utils/listQuery';
import { getSessionVersion } from '@core/api/tokens';
import { useAuthStore } from '@core/auth/auth.store';
import { AUTH_ME_QUERY_KEY } from '@core/auth/useBootstrapAuth';
import type { PageResponse } from '@shared/types/common';
import type { AdminCompany, AdminUser, AuditFilter, AuditLog, SystemUnit, UnitInput } from '../types';

export const adminKeys = { user: (id: string) => ['admin', id] as const };

export function useModeration(kind: 'companies' | 'users', keyword: string, status: string, page: number) {
  const actor = useAuthStore((state) => state.actor);
  return useQuery({
    queryKey: [...adminKeys.user(actor?.user.id ?? ''), kind, keyword, status, page],
    queryFn: async ({ signal }) => (await apiClient.get<PageResponse<AdminCompany | AdminUser>>(`/admin/${kind}`, { params: { keyword: keyword || undefined, status: status || undefined, page, size: 10 }, signal })).data,
    enabled: Boolean(actor?.systemRoles.includes('SYSTEM_ADMIN')), retry: false,
  });
}

export function useAdminUnits() {
  const actor = useAuthStore((state) => state.actor);
  return useQuery({
    queryKey: [...adminKeys.user(actor?.user.id ?? ''), 'units'],
    queryFn: async ({ signal }) => {
      const units = new Map<string, SystemUnit>();
      for (let page = 0; page < 20; page += 1) {
        const { data } = await apiClient.get<PageResponse<SystemUnit>>('/units', { params: { page, size: 100 }, signal });
        data.content.forEach((unit) => units.set(unit.id, unit));
        if (page + 1 >= data.totalPages) return [...units.values()];
      }
      throw new Error('Chưa thể tải đủ danh sách đơn vị.');
    }, enabled: Boolean(actor?.systemRoles.includes('SYSTEM_ADMIN')), retry: false,
  });
}

export function useAuditLogs(companyId: string | undefined, filter: AuditFilter, page: number) {
  const actor = useAuthStore((state) => state.actor);
  return useQuery({
    queryKey: companyId ? ['company', companyId, 'audit-logs', actor?.user.id, filter, page] : [...adminKeys.user(actor?.user.id ?? ''), 'audit-logs', filter, page],
    queryFn: async ({ signal }) => {
      const { companyId: selectedCompany, ...rest } = filter;
      return (await apiClient.get<PageResponse<AuditLog>>(companyId ? `/companies/${encodeURIComponent(companyId)}/audit-logs` : '/admin/audit-logs', {
        params: cleanQuery({ ...rest, ...(companyId ? {} : { companyId: selectedCompany }), page, size: 10 }), signal,
      })).data;
    }, enabled: Boolean(actor && (companyId ? actor.company?.companyId === companyId : actor.systemRoles.includes('SYSTEM_ADMIN'))), retry: false,
  });
}

type AdminAction = { type: 'companies' | 'users'; id: string; active: boolean } | { type: 'unit'; id?: string; payload: UnitInput };
export function useAdminMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (action: AdminAction) => {
      const session = getSessionVersion(), actor = useAuthStore.getState().actor;
      let unit: SystemUnit | undefined;
      if (action.type === 'unit') {
        const { active, ...input } = action.payload;
        unit = action.id ? (await apiClient.patch<SystemUnit>(`/units/${encodeURIComponent(action.id)}`, { ...input, active })).data
          : (await apiClient.post<SystemUnit>('/units', input)).data;
      } else await apiClient.post(`/admin/${action.type}/${encodeURIComponent(action.id)}/${action.active ? 'reactivate' : 'suspend'}`);
      if (session !== getSessionVersion()) return { current: false };
      const keys: ReadonlyArray<readonly unknown[]> = [adminKeys.user(actor?.user.id ?? ''), ...(action.type === 'unit' ? [['catalog', 'units']] : []),
        ...(action.type === 'companies' ? [['company', action.id]] : []),
        ...(action.type === 'companies' && action.id === actor?.company?.companyId ? [AUTH_ME_QUERY_KEY] : [])];
      await Promise.all(keys.map((queryKey) => queryClient.invalidateQueries({ queryKey })));
      return { current: session === getSessionVersion(), unit };
    },
  });
}

