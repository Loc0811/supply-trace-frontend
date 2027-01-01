import { cleanQuery } from '@shared/utils/listQuery';
import { apiClient } from '@core/api/client';
import { withIdempotencyKey } from '@core/api/idempotency';
import type { PageResponse } from '@shared/types/common';
import type { Workspace, WorkspaceDiscoveryItem, WorkspaceIncomingRequest, WorkspaceJoinCreated, WorkspaceJoinPayload, WorkspaceJoinRequest, WorkspaceListItem, WorkspacePartner, WorkspacePartnerStatusAction, WorkspacePayload, WorkspacePermissionDefinition, WorkspaceView } from '../types';

async function readManagementPages<T extends { id: string }>(load: (page: number) => Promise<PageResponse<T>>, signal?: AbortSignal): Promise<T[]> {
  const items = new Map<string, T>();
  for (let page = 0; page < 20; page += 1) {
    signal?.throwIfAborted();
    const result = await load(page);
    signal?.throwIfAborted();
    for (const item of result.content) items.set(item.id, item);
    if (page + 1 >= result.totalPages) return [...items.values()];
  }
  throw new Error('Chưa thể tải đầy đủ danh sách đối tác hoặc yêu cầu.');
}

export const workspaceApi = {
  async page(params: { page: number; q?: string; relation?: string }, signal?: AbortSignal): Promise<PageResponse<Workspace>> {
    const { data } = await apiClient.get<PageResponse<WorkspaceListItem>>('/workspaces', { params: cleanQuery({ size: 10, ...params }), signal });
    return { ...data, content: data.content.map(({ owner_company_id, owner_company_name, ...workspace }) => ({ ...workspace, ownerCompanyId: owner_company_id, ownerCompanyName: owner_company_name })) };
  },
  async list(page: number, signal?: AbortSignal): Promise<PageResponse<WorkspaceListItem>> {
    const { data } = await apiClient.get<PageResponse<WorkspaceListItem>>('/workspaces', { params: { page, size: 100 }, signal });
    return data;
  },
  async listAll(signal?: AbortSignal): Promise<Workspace[]> {
    // Complete lists are reserved for small form pickers and access lookups.
    const workspaces = new Map<string, Workspace>();
    for (let page = 0; page < 20; page += 1) {
      signal?.throwIfAborted();
      const result = await workspaceApi.list(page, signal);
      signal?.throwIfAborted();
      for (const { owner_company_id, owner_company_name, ...workspace } of result.content) {
        workspaces.set(workspace.id, { ...workspace, ownerCompanyId: owner_company_id, ownerCompanyName: owner_company_name });
      }
      if (page + 1 >= result.totalPages) return [...workspaces.values()];
    }
    throw new Error('Chưa thể tải đầy đủ danh sách không gian.');
  },
  async discover(q: string, page: number, signal?: AbortSignal): Promise<PageResponse<WorkspaceDiscoveryItem>> {
    const { data } = await apiClient.get<PageResponse<WorkspaceDiscoveryItem>>('/workspaces/discover', { params: { q: q.trim() || undefined, page, size: 4 }, signal });
    return data;
  },
  async myJoinRequests(page: number, signal?: AbortSignal): Promise<PageResponse<WorkspaceJoinRequest>> {
    const { data } = await apiClient.get<PageResponse<WorkspaceJoinRequest>>('/workspaces/my-join-requests', { params: { page, size: 5 }, signal });
    return data;
  },
  async create(payload: WorkspacePayload, key: string): Promise<WorkspaceView> {
    const { data } = await apiClient.post<WorkspaceView>('/workspaces', payload, withIdempotencyKey(key));
    return data;
  },
  async update(id: string, payload: WorkspacePayload): Promise<WorkspaceView> {
    const { data } = await apiClient.patch<WorkspaceView>(`/workspaces/${id}`, payload);
    return data;
  },
  async join({ workspaceId, message }: WorkspaceJoinPayload): Promise<WorkspaceJoinCreated> {
    const { data } = await apiClient.post<WorkspaceJoinCreated>(`/workspaces/${workspaceId}/join-requests`, { message });
    return data;
  },
  async companies(workspaceId: string, page: number, signal?: AbortSignal, size = 10): Promise<PageResponse<WorkspacePartner>> {
    const { data } = await apiClient.get<PageResponse<WorkspacePartner>>(`/workspaces/${workspaceId}/companies`, { params: { page, size }, signal });
    return data;
  },
  async requests(workspaceId: string, page: number, signal?: AbortSignal, size = 5): Promise<PageResponse<WorkspaceIncomingRequest>> {
    const { data } = await apiClient.get<PageResponse<WorkspaceIncomingRequest>>(`/workspaces/${workspaceId}/join-requests`, { params: { page, size }, signal });
    return data;
  },
  async companiesAll(workspaceId: string, signal?: AbortSignal): Promise<WorkspacePartner[]> {
    return readManagementPages((page) => workspaceApi.companies(workspaceId, page, signal, 100), signal);
  },
  async review(workspaceId: string, requestId: string, approve: boolean): Promise<void> {
    await apiClient.post(`/workspaces/${workspaceId}/join-requests/${requestId}/${approve ? 'approve' : 'reject'}`);
  },
  async setCompanyStatus(workspaceId: string, workspaceCompanyId: string, action: WorkspacePartnerStatusAction): Promise<void> {
    await apiClient.post(`/workspaces/${workspaceId}/companies/${workspaceCompanyId}/${action}`);
  },
  async permissions(signal?: AbortSignal): Promise<WorkspacePermissionDefinition[]> {
    const { data } = await apiClient.get<WorkspacePermissionDefinition[]>('/access/permissions', { signal });
    return data.filter((permission) => permission.scope === 'WORKSPACE');
  },
  async setCeiling(workspaceId: string, workspaceCompanyId: string, permissions: string[]): Promise<void> {
    await apiClient.put(`/workspaces/${workspaceId}/companies/${workspaceCompanyId}/permissions`, { permissions });
  },
};
