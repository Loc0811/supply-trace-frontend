import { useTripCommand } from './trips.api';
import { useQuery } from '@tanstack/react-query';
import { apiClient } from '@core/api/client';
import { tripKey } from './trips.api';
import type { PageResponse } from '@shared/types/common';
import type { TripScope, TransportInvitation, TransportBid, TransportAward } from '../types';

export function useTransportSelectionMutation(scope: TripScope) {
  return useTripCommand(scope);
}

export function useTransportInvitations(scope: TripScope, id: string, enabled = true) {
  return useQuery({ queryKey: [...tripKey(scope), 'detail', id, 'invitations'], enabled: scope.kind === 'ops' && enabled,
    retry: false, queryFn: async ({ signal }) => (await apiClient.get<TransportInvitation[]>(`/trips/${id}/invitations`, { signal })).data });
}
export function useMyTransportInvitations(companyId: string, page: number) {
  return useQuery({ queryKey: ['company', companyId, 'transport', 'market', 'invitations', page], enabled: !!companyId, retry: false,
    queryFn: async ({ signal }) => (await apiClient.get<PageResponse<TransportInvitation>>('/transport-market/invitations', { signal, params: { page, size: 10 } })).data });
}
export function useTransportBids(scope: TripScope, id: string, enabled = true) {
  return useQuery({ queryKey: [...tripKey(scope), 'detail', id, 'bids'], enabled: scope.kind === 'ops' && enabled, retry: false,
    queryFn: async ({ signal }) => (await apiClient.get<TransportBid[]>(`/trips/${id}/bids`, { signal })).data });
}
export function useTransportAwards(scope: TripScope, id: string, enabled = true) {
  return useQuery({ queryKey: [...tripKey(scope), 'detail', id, 'awards'], enabled: scope.kind === 'ops' && enabled, retry: false,
    queryFn: async ({ signal }) => (await apiClient.get<TransportAward[]>(`/trips/${id}/awards`, { signal })).data });
}
