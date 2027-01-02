import { useQueryClient } from '@tanstack/react-query';
import { useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { AUTH_ME_QUERY_KEY } from '@core/auth/useBootstrapAuth';
import { useAuthStore } from '@core/auth/auth.store';
import type { ActorContext } from '@core/auth/auth.types';
import { getSessionVersion } from '@core/api/tokens';

export function useCompanyContext() {
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  return useCallback(async () => {
    const version = getSessionVersion();
    await queryClient.invalidateQueries({ queryKey: AUTH_ME_QUERY_KEY }, { throwOnError: true });
    if (version !== getSessionVersion()) return false;
    const actor = queryClient.getQueryData<ActorContext>(AUTH_ME_QUERY_KEY);
    if (!actor) throw new Error('Chưa thể tải thông tin tài khoản.');
    useAuthStore.getState().setActor(actor);
    if (actor.company) navigate('/home/dashboard', { replace: true });
    return Boolean(actor.company);
  }, [queryClient, navigate]);
}
