import { useQuery } from '@tanstack/react-query';
import { companyApi } from './company.api';

export const companyKeys = {
  detail: (id: string) => ['company', id] as const,
  bundles: (id: string) => ['company', id, 'bundles'] as const,
  members: (id: string) => ['company', id, 'members'] as const,
  requests: (id: string) => ['company', id, 'join-requests'] as const,
  workspaces: (id: string) => ['company', id, 'workspaces'] as const,
};

export function useCompanyQuery(id: string) {
  return useQuery({ queryKey: companyKeys.detail(id), queryFn: ({ signal }) => companyApi.get(id, signal), enabled: Boolean(id), staleTime: 60_000 });
}

export function useCompanyBundles(id: string) {
  return useQuery({ queryKey: companyKeys.bundles(id), queryFn: ({ signal }) => companyApi.bundles(id, signal), enabled: Boolean(id) });
}

export function useCompanyMembers(id: string, page: number) {
  return useQuery({ queryKey: [...companyKeys.members(id), page], queryFn: ({ signal }) => companyApi.members(id, page, signal), enabled: Boolean(id) });
}

export function useCompanyRequests(id: string, page: number) {
  return useQuery({ queryKey: [...companyKeys.requests(id), page], queryFn: ({ signal }) => companyApi.requests(id, page, signal), enabled: Boolean(id) });
}

export function useCompanyWorkspaces(id: string, page: number) {
  return useQuery({ queryKey: [...companyKeys.workspaces(id), page], queryFn: ({ signal }) => companyApi.workspaces(page, signal), enabled: Boolean(id) });
}
