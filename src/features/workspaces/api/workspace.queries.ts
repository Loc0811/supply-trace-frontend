import { useQuery } from '@tanstack/react-query';
import { apiClient } from '@core/api/client';
import { workspaceApi } from './workspace.api';

export const workspaceKeys = {
  list: (companyId: string) => ['company', companyId, 'workspace-list'] as const,
  discover: (companyId: string) => ['company', companyId, 'workspace-discover'] as const,
  myRequests: (companyId: string) => ['company', companyId, 'workspace-my-join-requests'] as const,
  partners: (companyId: string, workspaceId: string) => ['company', companyId, 'workspace', workspaceId, 'partners'] as const,
  requests: (companyId: string, workspaceId: string) => ['company', companyId, 'workspace', workspaceId, 'join-requests'] as const,
  permissions: ['access', 'permissions', 'workspace'] as const,
};

export function useWorkspacePermissionCatalog() {
  return useQuery({ queryKey: workspaceKeys.permissions, queryFn: ({ signal }) => workspaceApi.permissions(signal), staleTime: 300_000, refetchOnMount: 'always', retry: false });
}

export function useWorkspacePartners(companyId: string, workspaceId: string, enabled = true) {
  return useQuery({
    queryKey: workspaceKeys.partners(companyId, workspaceId),
    queryFn: ({ signal }) => workspaceApi.companiesAll(workspaceId, signal), enabled: Boolean(companyId && workspaceId && enabled), retry: false,
  });
}

export function useWorkspaceRequests(companyId: string, workspaceId: string, enabled = true) {
  return useQuery({
    queryKey: workspaceKeys.requests(companyId, workspaceId),
    queryFn: ({ signal }) => workspaceApi.requestsAll(workspaceId, signal), enabled: Boolean(companyId && workspaceId && enabled), retry: false,
  });
}

export function useWorkspaceDiscovery(companyId: string, q: string, page: number) {
  return useQuery({
    queryKey: [...workspaceKeys.discover(companyId), q, page],
    queryFn: ({ signal }) => workspaceApi.discover(q, page, signal), enabled: Boolean(companyId), retry: false,
  });
}

export function useMyWorkspaceRequests(companyId: string, page: number) {
  return useQuery({
    queryKey: [...workspaceKeys.myRequests(companyId), page],
    queryFn: ({ signal }) => workspaceApi.myJoinRequests(page, signal), enabled: Boolean(companyId), retry: false,
  });
}

export function useWorkspaceList(companyId: string) {
  return useQuery({
    queryKey: workspaceKeys.list(companyId), queryFn: ({ signal }) => workspaceApi.listAll(signal),
    enabled: Boolean(companyId), staleTime: 60_000, retry: false,
  });
}

export function useWorkspaceCompanyName(companyId: string) {
  const query = useQuery({
    queryKey: ['company', companyId],
    queryFn: async ({ signal }) => (await apiClient.get<{ name: string }>(`/companies/${companyId}`, { signal })).data,
    enabled: Boolean(companyId), staleTime: 60_000,
  });
  return query.data?.name ?? 'Công ty của bạn';
}
