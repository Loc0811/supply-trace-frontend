import { useMutation, useQueryClient } from '@tanstack/react-query';
import { getSessionVersion } from '@core/api/tokens';
import { parseApiError } from '@core/api/problem';
import { AUTH_ME_QUERY_KEY } from '@core/auth/useBootstrapAuth';
import type { BundleCode } from '@shared/types/common';
import type { UpdateCompanyPayload } from '../types';
import { companyApi } from './company.api';
import { companyKeys } from './company.queries';
import { roleKeys } from './roles.api';

type CompanyAction =
  | { type: 'profile'; payload: UpdateCompanyPayload }
  | { type: 'bundle'; code: BundleCode; enabled: boolean }
  | { type: 'review'; id: string; approve: boolean }
  | { type: 'member'; id: string; active: boolean };

export function useCompanyMutation(companyId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (action: CompanyAction) => {
      const version = getSessionVersion();
      const profile = action.type === 'profile' ? await companyApi.update(companyId, action.payload) : undefined;
      if (action.type === 'bundle') await companyApi.setBundle(companyId, action.code, action.enabled);
      if (action.type === 'review') await companyApi.review(companyId, action.id, action.approve);
      if (action.type === 'member') await companyApi.setMemberStatus(companyId, action.id, action.active);
      if (version !== getSessionVersion()) return false;
      if (profile) {
        await queryClient.cancelQueries({ queryKey: companyKeys.detail(companyId), exact: true });
        if (version !== getSessionVersion()) return false;
        queryClient.setQueryData(companyKeys.detail(companyId), profile);
      }
      const keys = action.type === 'bundle' ? [companyKeys.bundles(companyId), roleKeys.list(companyId), AUTH_ME_QUERY_KEY]
        : action.type === 'review' || action.type === 'member' ? [companyKeys.members(companyId), companyKeys.requests(companyId)] : [];
      await Promise.all(keys.map((queryKey) => queryClient.invalidateQueries({ queryKey })));
      return version === getSessionVersion();
    },
    onError: async (error, action) => {
      if (action.type === 'bundle') {
        await Promise.all([companyKeys.bundles(companyId), roleKeys.list(companyId), AUTH_ME_QUERY_KEY].map((queryKey) => queryClient.invalidateQueries({ queryKey })));
      }
      if (parseApiError(error).status === 409) {
        void queryClient.invalidateQueries({ queryKey: companyKeys.members(companyId) });
        void queryClient.invalidateQueries({ queryKey: companyKeys.requests(companyId) });
      }
    },
  });
}
