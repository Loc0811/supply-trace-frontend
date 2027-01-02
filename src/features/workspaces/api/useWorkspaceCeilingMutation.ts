import { useMutation, useQueryClient } from '@tanstack/react-query';
import { getSessionVersion } from '@core/api/tokens';
import { parseApiError } from '@core/api/problem';
import { useAuthStore } from '@core/auth/auth.store';
import { AUTH_ME_QUERY_KEY } from '@core/auth/useBootstrapAuth';
import { workspaceApi } from './workspace.api';
import { workspaceKeys } from './workspace.queries';

export function useWorkspaceCeilingMutation(companyId: string, workspaceId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ workspaceCompanyId, permissions }: { workspaceCompanyId: string; permissions: string[] }) => {
      const version = getSessionVersion();
      const current = () => version === getSessionVersion() && useAuthStore.getState().actor?.company?.companyId === companyId;
      if (!current()) return false;
      try {
        await workspaceApi.setCeiling(workspaceId, workspaceCompanyId, permissions);
      } catch (error) {
        if (current() && [409, 422].includes(parseApiError(error).status)) await queryClient.invalidateQueries({ queryKey: workspaceKeys.partners(companyId, workspaceId) });
        throw error;
      }
      if (!current()) return false;
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ['company', companyId, 'workspace', workspaceId] }),
        queryClient.invalidateQueries({ queryKey: AUTH_ME_QUERY_KEY }),
      ]);
      return current();
    },
  });
}
