import { useCallback } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { getSessionVersion } from '@core/api/tokens';
import { useAuthStore } from '@core/auth/auth.store';
import type { ActorContext } from '@core/auth/auth.types';
import { AUTH_ME_QUERY_KEY } from '@core/auth/useBootstrapAuth';
import { workspaceKeys } from './workspace.queries';

export function useWorkspaceAccessSync(companyId: string) {
  const queryClient = useQueryClient();
  return useCallback(async () => {
    const version = getSessionVersion();
    const current = () => version === getSessionVersion() && useAuthStore.getState().actor?.company?.companyId === companyId;
    if (!current()) return false;
    await queryClient.invalidateQueries({ queryKey: AUTH_ME_QUERY_KEY }, { throwOnError: true, cancelRefetch: false });
    if (!current()) return false;
    const actor = queryClient.getQueryData<ActorContext>(AUTH_ME_QUERY_KEY);
    if (!actor || actor.company?.companyId !== companyId) throw new Error('Chưa thể tải thông tin tài khoản.');
    useAuthStore.getState().setActor(actor);
    await Promise.all([
      workspaceKeys.list(companyId), ['company', companyId, 'workspace-switcher'], ['company', companyId, 'workspaces'],
    ].map((queryKey) => queryClient.invalidateQueries({ queryKey }, { cancelRefetch: false })));
    return current();
  }, [companyId, queryClient]);
}
