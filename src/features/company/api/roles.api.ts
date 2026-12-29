import { useQuery } from '@tanstack/react-query';
import { apiClient } from '@core/api/client';
import type { PageResponse } from '@shared/types/common';
import type { CompanyRole, PermissionDefinition } from '../types';

export const roleKeys = {
  list: (companyId: string) => ['company', companyId, 'roles'] as const,
  permissions: ['access', 'permissions', 'company'] as const,
};

export const rolesApi = {
  async list(companyId: string, signal?: AbortSignal): Promise<CompanyRole[]> {
    const roles: CompanyRole[] = [];
    for (let page = 0; page < 20; page += 1) {
      const { data } = await apiClient.get<PageResponse<CompanyRole>>(`/companies/${companyId}/roles`, { params: { page, size: 100 }, signal });
      roles.push(...data.content);
      if (page + 1 >= data.totalPages) return roles;
    }
    throw new Error('Chưa thể tải đầy đủ danh sách vai trò.');
  },
  async permissions(signal?: AbortSignal): Promise<PermissionDefinition[]> {
    const { data } = await apiClient.get<PermissionDefinition[]>('/access/permissions', { signal });
    return data.filter((permission) => permission.scope === 'COMPANY');
  },
  async create(companyId: string, name: string): Promise<CompanyRole> {
    const { data } = await apiClient.post<CompanyRole>(`/companies/${companyId}/roles`, { name });
    return data;
  },
  async update(companyId: string, roleId: string, payload: { name?: string; status?: CompanyRole['status'] }): Promise<CompanyRole> {
    const { data } = await apiClient.patch<CompanyRole>(`/companies/${companyId}/roles/${roleId}`, payload);
    return data;
  },
  async setPermissions(companyId: string, roleId: string, permissions: string[]): Promise<void> {
    await apiClient.put(`/companies/${companyId}/roles/${roleId}/permissions`, { permissions });
  },
  async assign(companyId: string, membershipId: string, roleIds: string[]): Promise<void> {
    await apiClient.put(`/companies/${companyId}/members/${membershipId}/roles`, { roleIds });
  },
};

export function useCompanyRoles(companyId: string) {
  return useQuery({ queryKey: roleKeys.list(companyId), queryFn: ({ signal }) => rolesApi.list(companyId, signal), enabled: Boolean(companyId) });
}

export function useCompanyPermissions() {
  return useQuery({ queryKey: roleKeys.permissions, queryFn: ({ signal }) => rolesApi.permissions(signal), staleTime: 300_000, refetchOnMount: 'always' });
}
