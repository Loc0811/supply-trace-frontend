import { useMutation, useQueryClient } from '@tanstack/react-query';
import { getSessionVersion } from '@core/api/tokens';
import { useUiStore } from '@core/ui/ui.store';
import { companyApi } from './company.api';
import { companyKeys } from './company.queries';
import { companyError } from './company.errors';

export function useApproveCompanyRequest(companyId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    onMutate: () => getSessionVersion(),
    mutationFn: async ({ requestId, roleIds }: { requestId: string; roleIds?: string[] }) => {
      const version = getSessionVersion();
      await companyApi.review(companyId, requestId, true, roleIds);
      return version === getSessionVersion();
    },
    onError: (error, _variables, version) => {
      if (version !== getSessionVersion()) return;
      useUiStore.getState().toastError(companyError(error, 'Chưa thể duyệt yêu cầu gia nhập. Vui lòng thử lại.'));
    },
    onSettled: async (_data, _error, _variables, version) => {
      if (version !== getSessionVersion()) return;
      await Promise.all([companyKeys.members(companyId), companyKeys.requests(companyId)].map((queryKey) => queryClient.invalidateQueries({ queryKey })));
    },
  });
}
