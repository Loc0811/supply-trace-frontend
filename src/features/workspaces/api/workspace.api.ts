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
  async list(page: number, signal?: AbortSignal): Promise<PageResponse<WorkspaceListItem>> {
    const { data } = await apiClient.get<PageResponse<WorkspaceListItem>>('/workspaces', { params: { page, size: 100 }, signal });
    return data;
  },
  async listAll(signal?: AbortSignal): Promise<Workspace[]> {
    // BE has no search/relation filters. Load every page before filtering/counting locally.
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
  },`n};

