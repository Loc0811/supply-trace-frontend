import { useQuery } from '@tanstack/react-query';
import { apiClient } from '@core/api/client';
import { workspaceApi } from './workspace.api';

export const workspaceKeys = {
  list: (companyId: string) => ['company', companyId, 'workspace-list'] as const,
  discover: (companyId: string) => ['company', companyId, 'workspace-discover'] as const,
  myRequests: (companyId: string) => ['company', companyId, 'workspace-my-join-requests'] as const,`n};
`nexport function useWorkspaceDiscovery(companyId: string, q: string, page: number) {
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

