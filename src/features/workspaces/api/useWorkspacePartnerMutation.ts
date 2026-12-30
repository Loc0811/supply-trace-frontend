import { useMutation, useQueryClient } from '@tanstack/react-query';
import { getSessionVersion } from '@core/api/tokens';
import { parseApiError } from '@core/api/problem';
import { useAuthStore } from '@core/auth/auth.store';
import { workspaceApi } from './workspace.api';
import { workspaceKeys } from './workspace.queries';
import type { WorkspacePartnerStatusAction } from '../types';

export type WorkspacePartnerAction =
  | { type: 'review'; requestId: string; approve: boolean }
  | { type: 'status'; workspaceCompanyId: string; action: WorkspacePartnerStatusAction };

export function useWorkspacePartnerMutation(companyId: string, workspaceId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (action: WorkspacePartnerAction) => {
      const version = getSessionVersion();
      const current = () => version === getSessionVersion() && useAuthStore.getState().actor?.company?.companyId === companyId;
      if (!current()) return false;
      const invalidate = () => Promise.all([
        workspaceKeys.partners(companyId, workspaceId), workspaceKeys.requests(companyId, workspaceId),
        workspaceKeys.discover(companyId), workspaceKeys.myRequests(companyId),
      ].map((queryKey) => queryClient.invalidateQueries({ queryKey })));
      try {
        if (action.type === 'review') await workspaceApi.review(workspaceId, action.requestId, action.approve);
        else await workspaceApi.setCompanyStatus(workspaceId, action.workspaceCompanyId, action.action);
      } catch (error) {
        if (current() && [409, 422].includes(parseApiError(error).status)) await invalidate();
        throw error;
      }
      if (!current()) return false;
      await invalidate();
      return current();
    },
  });
}
