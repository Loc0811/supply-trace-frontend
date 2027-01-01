import { cleanQuery } from '@shared/utils/listQuery';
import type { ListQuery } from '@shared/utils/listQuery';
import { useQuery } from '@tanstack/react-query';
import { apiClient } from '@core/api/client';
import type { PageResponse } from '@shared/types/common';
import type { WorkspaceEmployee, WorkspaceMember, WorkspaceRole } from '../types';

export const workspacePeopleKeys = {
  myPermissions: (companyId: string, workspaceId: string) => ['company', companyId, 'workspace', workspaceId, 'my-permissions'] as const,
  all: (companyId: string, workspaceId: string) => ['company', companyId, 'workspace', workspaceId, 'people'] as const,
  roles: (companyId: string, workspaceId: string) => [...workspacePeopleKeys.all(companyId, workspaceId), 'roles'] as const,
  members: (companyId: string, workspaceId: string) => [...workspacePeopleKeys.all(companyId, workspaceId), 'members'] as const,
  employees: (companyId: string) => ['company', companyId, 'workspace-employees'] as const,
};

async function listAll<T extends { id: string }>(url: string, signal?: AbortSignal): Promise<T[]> {
  const result = new Map<string, T>();
  for (let page = 0; page < 20; page += 1) {
    signal?.throwIfAborted();
    const { data } = await apiClient.get<PageResponse<T>>(url, { params: { page, size: 100 }, signal });
    signal?.throwIfAborted();
    data.content.forEach((item) => result.set(item.id, item));
    if (page + 1 >= data.totalPages) return [...result.values()];
  }
  throw new Error('Chưa thể tải đầy đủ danh sách nhân sự hoặc vai trò.');
}

export const workspaceRolesApi = {
  async myPermissions(workspaceId: string, signal?: AbortSignal): Promise<string[]> {
    const { data } = await apiClient.get<string[]>(`/workspaces/${workspaceId}/my-permissions`, { signal });
    return data;
  },
  roles: (workspaceId: string, signal?: AbortSignal) => listAll<WorkspaceRole>(`/workspaces/${workspaceId}/roles`, signal),
  members: (workspaceId: string, signal?: AbortSignal) => listAll<WorkspaceMember>(`/workspaces/${workspaceId}/members`, signal),
  employees: (companyId: string, signal?: AbortSignal) => listAll<WorkspaceEmployee>(`/companies/${companyId}/members`, signal),
  async add(workspaceId: string, companyMembershipId: string): Promise<void> {
    await apiClient.post(`/workspaces/${workspaceId}/members`, { companyMembershipId });
  },
  async remove(workspaceId: string, workspaceMembershipId: string): Promise<void> {
    await apiClient.delete(`/workspaces/${workspaceId}/members/${workspaceMembershipId}`);
  },
  async create(workspaceId: string, name: string): Promise<WorkspaceRole> {
    return (await apiClient.post<WorkspaceRole>(`/workspaces/${workspaceId}/roles`, { name })).data;
  },
  async update(workspaceId: string, roleId: string, payload: { name: string; status: WorkspaceRole['status'] }): Promise<WorkspaceRole> {
    return (await apiClient.patch<WorkspaceRole>(`/workspaces/${workspaceId}/roles/${roleId}`, payload)).data;
  },
  async setPermissions(workspaceId: string, roleId: string, permissions: string[]): Promise<void> {
    await apiClient.put(`/workspaces/${workspaceId}/roles/${roleId}/permissions`, { permissions });
  },
  async assign(workspaceId: string, workspaceMembershipId: string, roleIds: string[]): Promise<void> {
    await apiClient.put(`/workspaces/${workspaceId}/members/${workspaceMembershipId}/roles`, { roleIds });
  },
};

export function useMyWorkspacePermissions(companyId: string, workspaceId: string) {
  return useQuery({
    queryKey: workspacePeopleKeys.myPermissions(companyId, workspaceId),
    queryFn: ({ signal }) => workspaceRolesApi.myPermissions(workspaceId, signal),
    enabled: Boolean(companyId && workspaceId), retry: false,
  });
}

export function useWorkspaceMembers(companyId: string, workspaceId: string, enabled = true) {
  return useQuery({ queryKey: workspacePeopleKeys.members(companyId, workspaceId), queryFn: ({ signal }) => workspaceRolesApi.members(workspaceId, signal), enabled: Boolean(companyId && workspaceId && enabled), retry: false });
}

export function useWorkspaceRoles(companyId: string, workspaceId: string) {
  return useQuery({ queryKey: workspacePeopleKeys.roles(companyId, workspaceId), queryFn: ({ signal }) => workspaceRolesApi.roles(workspaceId, signal), enabled: Boolean(companyId && workspaceId), retry: false });
}

export function useWorkspaceEmployees(companyId: string) {
  return useQuery({ queryKey: workspacePeopleKeys.employees(companyId), queryFn: ({ signal }) => workspaceRolesApi.employees(companyId, signal), enabled: Boolean(companyId), retry: false });
}

export function useWorkspaceMemberPage(companyId: string, workspaceId: string, params: ListQuery) {
  return useQuery({ queryKey: [...workspacePeopleKeys.members(companyId, workspaceId), 'page', params], enabled: !!companyId && !!workspaceId, retry: false,
    queryFn: async ({ signal }) => (await apiClient.get<PageResponse<WorkspaceMember>>('/workspaces/'+workspaceId+'/members', { params: cleanQuery({ page: 0, size: 10, ...params }), signal })).data,
  });
}
