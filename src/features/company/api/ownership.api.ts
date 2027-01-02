import { useEffect, useRef, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { apiClient } from '@core/api/client';
import { getSessionVersion } from '@core/api/tokens';
import { parseApiError } from '@core/api/problem';
import { AUTH_ME_QUERY_KEY } from '@core/auth/useBootstrapAuth';
import { useAuthStore } from '@core/auth/auth.store';
import { stompManager } from '@core/realtime/stompClient';
import type { OwnershipTransferView } from '../types';
import { companyKeys } from './company.queries';

export const ownershipKeys = {
  list: (companyId: string) => ['company', companyId, 'ownership-transfers'] as const,
};

const base = (companyId: string) => `/companies/${encodeURIComponent(companyId)}/ownership-transfers`;

export function useOwnershipTransfers(companyId: string, ownerUserId?: string, busy = false) {
  const queryClient = useQueryClient();
  const actor = useAuthStore((state) => state.actor);
  const [now, setNow] = useState(Date.now);
  const synced = useRef(new Set<string>());
  useEffect(() => {
    const session = getSessionVersion();
    return stompManager.onReconnect(() => {
      if (session === getSessionVersion()) void queryClient.invalidateQueries({ queryKey: ownershipKeys.list(companyId) });
    });
  }, [companyId, queryClient]);
  const query = useQuery({
    queryKey: ownershipKeys.list(companyId),
    queryFn: async ({ signal }) => (await apiClient.get<OwnershipTransferView[]>(base(companyId), { signal })).data,
    enabled: Boolean(companyId),
    retry: false,
    refetchInterval: (query) => query.state.data?.some((item) => item.status === 'PENDING') ? 30_000 : false,
  });
  useEffect(() => {
    setNow(Date.now());
    const expiry = Math.min(...(query.data ?? []).filter((item) => item.status === 'PENDING' && Date.parse(item.expiresAt) > Date.now()).map((item) => Date.parse(item.expiresAt)));
    if (!Number.isFinite(expiry)) return;
    const timer = window.setTimeout(() => {
      setNow(Date.now());
      void queryClient.invalidateQueries({ queryKey: ownershipKeys.list(companyId) });
    }, Math.max(0, expiry - Date.now()) + 50);
    return () => window.clearTimeout(timer);
  }, [query.data, companyId, queryClient]);

  useEffect(() => {
    const accepted = query.data?.find((item) => item.status === 'ACCEPTED');
    if (!ownerUserId || busy || !accepted || synced.current.has(accepted.id)) return;
    const shouldOwn = accepted.toUserId === actor?.user.id;
    if (ownerUserId === accepted.toUserId && Boolean(actor?.company?.owner) === shouldOwn) return;
    synced.current.add(accepted.id);
    void queryClient.invalidateQueries({ queryKey: companyKeys.detail(companyId) });
    void queryClient.invalidateQueries({ queryKey: AUTH_ME_QUERY_KEY });
  }, [query.data, actor?.company?.owner, actor?.user.id, companyId, ownerUserId, queryClient, busy]);

  const statusOf = (item: OwnershipTransferView) => item.status === 'PENDING' && Date.parse(item.expiresAt) <= now ? 'EXPIRED' : item.status;
  return { ...query, statusOf, pending: query.data?.find((item) => statusOf(item) === 'PENDING') };
}

export type OwnershipAction =
  | { type: 'create'; toUserId: string }
  | { type: 'accept' | 'reject' | 'cancel'; transferId: string };

export function useOwnershipMutation(companyId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (action: OwnershipAction) => {
      const session = getSessionVersion();
      try {
        if (action.type === 'create') await apiClient.post(base(companyId), { toUserId: action.toUserId });
        else await apiClient.post(`${base(companyId)}/${encodeURIComponent(action.transferId)}/${action.type}`);
      } catch (error) {
        if (session === getSessionVersion() && [403, 404, 409, 422].includes(parseApiError(error).status)) {
          void queryClient.invalidateQueries({ queryKey: companyKeys.detail(companyId) });
          void queryClient.invalidateQueries({ queryKey: AUTH_ME_QUERY_KEY });
        }
        throw error;
      }
      if (session !== getSessionVersion()) return false;
      // Refresh the authoritative owner and default roles; never infer them locally.
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: companyKeys.detail(companyId) }),
        queryClient.invalidateQueries({ queryKey: AUTH_ME_QUERY_KEY }),
      ]);
      return session === getSessionVersion();
    },
  });
}
