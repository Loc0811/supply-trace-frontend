import { useMutation, useQueryClient } from '@tanstack/react-query';
import { getSessionVersion } from '@core/api/tokens';
import { parseApiError } from '@core/api/problem';
import { useAuthStore } from '@core/auth/auth.store';
import { AUTH_ME_QUERY_KEY } from '@core/auth/useBootstrapAuth';
import type { WorkspaceRole } from '../types';
import { workspacePeopleKeys, workspaceRolesApi } from './workspaceRoles.api';
import { workspaceKeys } from './workspace.queries';

type PeopleAction =
  | { type: 'add'; companyMembershipId: string }
  | { type: 'remove'; workspaceMembershipId: string }
  | { type: 'assign'; workspaceMembershipId: string; roleIds: string[] }
  | { type: 'create'; name: string }
  | { type: 'update'; id: string; name: string; status: WorkspaceRole['status'] }
  | { type: 'permissions'; id: string; permissions: string[] };

export function useWorkspacePeopleMutation(companyId: string, workspaceId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (action: PeopleAction) => {
      const version = getSessionVersion();
      const current = () => version === getSessionVersion() && useAuthStore.getState().actor?.company?.companyId === companyId;
      let role: WorkspaceRole | undefined;
      if (!current()) return { current: false, role };
      try {
        if (action.type === 'add') await workspaceRolesApi.add(workspaceId, action.companyMembershipId);
        if (action.type === 'remove') await workspaceRolesApi.remove(workspaceId, action.workspaceMembershipId);
        if (action.type === 'assign') await workspaceRolesApi.assign(workspaceId, action.workspaceMembershipId, action.roleIds);
        if (action.type === 'create') role = await workspaceRolesApi.create(workspaceId, action.name);
        if (action.type === 'update') role = await workspaceRolesApi.update(workspaceId, action.id, { name: action.name, status: action.status });
        if (action.type === 'permissions') await workspaceRolesApi.setPermissions(workspaceId, action.id, action.permissions);
      } catch (error) {
        if (current() && [403, 422].includes(parseApiError(error).status)) await Promise.all([
          workspacePeopleKeys.myPermissions(companyId, workspaceId),
          workspaceKeys.partners(companyId, workspaceId), workspaceKeys.permissions,
        ].map((queryKey) => queryClient.invalidateQueries({ queryKey })));
        throw error;
      } finally {
        if (current()) await Promise.all([
          workspacePeopleKeys.all(companyId, workspaceId), AUTH_ME_QUERY_KEY,
        ].map((queryKey) => queryClient.invalidateQueries({ queryKey })));
      }
      return { current: current(), role };
    },
  });
}
