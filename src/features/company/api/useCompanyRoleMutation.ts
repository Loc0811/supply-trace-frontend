import { useMutation, useQueryClient } from '@tanstack/react-query';
import { getSessionVersion } from '@core/api/tokens';
import { AUTH_ME_QUERY_KEY } from '@core/auth/useBootstrapAuth';
import type { CompanyRole } from '../types';
import { rolesApi, roleKeys } from './roles.api';

type RoleAction =
  | { type: 'create'; name: string }
  | { type: 'update'; id: string; name: string; status: CompanyRole['status'] }
  | { type: 'permissions'; id: string; permissions: string[] }
  | { type: 'assign'; membershipId: string; roleIds: string[] };

export function useCompanyRoleMutation(companyId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    onMutate: () => getSessionVersion(),
    mutationFn: async (action: RoleAction) => {
      const version = getSessionVersion();
      let role: CompanyRole | undefined;
      if (action.type === 'create') role = await rolesApi.create(companyId, action.name);
      if (action.type === 'update') role = await rolesApi.update(companyId, action.id, { name: action.name, status: action.status });
      if (action.type === 'permissions') await rolesApi.setPermissions(companyId, action.id, action.permissions);
      if (action.type === 'assign') await rolesApi.assign(companyId, action.membershipId, action.roleIds);
      return { role, current: version === getSessionVersion() };
    },
    onSettled: async (data, _error, action, version) => {
      if (version !== getSessionVersion() || data?.current === false) return;
      const keys = action.type === 'permissions' || action.type === 'assign'
        ? [['company', companyId], AUTH_ME_QUERY_KEY] : [roleKeys.list(companyId)];
      await Promise.all(keys.map((queryKey) => queryClient.invalidateQueries({ queryKey })));
    },
  });
}
