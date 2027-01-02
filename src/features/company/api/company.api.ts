import { apiClient } from '@core/api/client';
import { useQuery } from '@tanstack/react-query';
import { useAuthStore } from '@core/auth/auth.store';
import { withIdempotencyKey } from '@core/api/idempotency';
import type { BundleCode, PageResponse } from '@shared/types/common';
import type { CompanyBundle, CompanyDiscoveryItem, CompanyJoinRequest, CompanyJoinRequestItem, CompanyMember, CompanyView, CompanyWorkspace, CreateCompanyPayload, JoinCompanyPayload, JoinRequestCreated, UpdateCompanyPayload } from '../types';

export const companyApi = {
  async discover(search: string, page: number, signal?: AbortSignal): Promise<PageResponse<CompanyDiscoveryItem>> {
    const { data } = await apiClient.get<PageResponse<CompanyDiscoveryItem>>('/companies/discover', { params: { q: search || undefined, page, size: 6 }, signal });
    return data;
  },
  async myJoinRequests(page: number, signal?: AbortSignal): Promise<PageResponse<CompanyJoinRequestItem>> {
    const { data } = await apiClient.get<PageResponse<CompanyJoinRequestItem>>('/companies/my-join-requests', { params: { page, size: 10 }, signal });
    return data;
  },
  async get(companyId: string, signal?: AbortSignal): Promise<CompanyView> {
    const { data } = await apiClient.get<CompanyView>(`/companies/${companyId}`, { signal });
    return data;
  },
  async update(companyId: string, payload: UpdateCompanyPayload): Promise<CompanyView> {
    const { data } = await apiClient.patch<CompanyView>(`/companies/${companyId}`, payload);
    return data;
  },
  async bundles(companyId: string, signal?: AbortSignal): Promise<CompanyBundle[]> {
    const { data } = await apiClient.get<CompanyBundle[]>(`/companies/${companyId}/bundles`, { signal });
    return data;
  },
  async setBundle(companyId: string, code: BundleCode, enabled: boolean): Promise<void> {
    await apiClient.post(`/companies/${companyId}/bundles/${code}/${enabled ? 'enable' : 'disable'}`);
  },
  async members(companyId: string, page: number, signal?: AbortSignal, size = 10): Promise<PageResponse<CompanyMember>> {
    const { data } = await apiClient.get<PageResponse<CompanyMember>>(`/companies/${companyId}/members`, { params: { page, size }, signal });
    return data;
  },
  async requests(companyId: string, page: number, signal?: AbortSignal): Promise<PageResponse<CompanyJoinRequest>> {
    const { data } = await apiClient.get<PageResponse<CompanyJoinRequest>>(`/companies/${companyId}/join-requests`, { params: { page, size: 5 }, signal });
    return data;
  },
  async review(companyId: string, requestId: string, approve: boolean, roleIds?: string[]): Promise<void> {
    await apiClient.post(`/companies/${companyId}/join-requests/${requestId}/${approve ? 'approve' : 'reject'}`, approve && roleIds?.length ? { roleIds } : undefined);
  },
  async setMemberStatus(companyId: string, membershipId: string, active: boolean): Promise<void> {
    await apiClient.post(`/companies/${companyId}/members/${membershipId}/${active ? 'reactivate' : 'suspend'}`);
  },
  async leave(companyId: string): Promise<void> {
    await apiClient.post(`/companies/${companyId}/leave`);
  },
  async workspaces(page: number, signal?: AbortSignal): Promise<PageResponse<CompanyWorkspace>> {
    const { data } = await apiClient.get<PageResponse<CompanyWorkspace>>('/workspaces', { params: { page, size: 6 }, signal });
    return data;
  },
  async create(payload: CreateCompanyPayload, attemptKey: string): Promise<CompanyView> {
    const { data } = await apiClient.post<CompanyView>('/companies', payload, withIdempotencyKey(attemptKey));
    return data;
  },
  async join({ companyId, message }: JoinCompanyPayload): Promise<JoinRequestCreated> {
    const { data } = await apiClient.post<JoinRequestCreated>(`/companies/${companyId}/join-requests`, { message });
    return data;
  },
};

export const companyDiscoveryKeys = {
  discover: (userId: string) => ['companies', userId, 'discover'] as const,
  myRequests: (userId: string) => ['companies', userId, 'my-join-requests'] as const,
};

export function useCompanyDiscovery(search: string, page: number) {
  const userId = useAuthStore((state) => state.actor?.user.id ?? '');
  const authenticated = useAuthStore((state) => state.isAuthenticated);
  return useQuery({
    queryKey: [...companyDiscoveryKeys.discover(userId), search, page],
    queryFn: ({ signal }) => companyApi.discover(search, page, signal),
    enabled: Boolean(userId) && authenticated,
    staleTime: 0,
    retry: false,
  });
}

export function useMyCompanyJoinRequests(page: number, enabled = true) {
  const userId = useAuthStore((state) => state.actor?.user.id ?? '');
  const authenticated = useAuthStore((state) => state.isAuthenticated);
  return useQuery({
    queryKey: [...companyDiscoveryKeys.myRequests(userId), page],
    queryFn: ({ signal }) => companyApi.myJoinRequests(page, signal),
    enabled: Boolean(userId) && authenticated && enabled,
    staleTime: 0,
    retry: false,
  });
}
