import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { apiClient } from '@core/api/client';
import { parseApiError } from '@core/api/problem';
import { getSessionVersion } from '@core/api/tokens';
import type { PageResponse } from '@shared/types/common';
import type { CertificateInput, CertificateView } from '../types';

const path = (companyId: string) => `/companies/${companyId}/certificates`;
const certificatesKey = (companyId: string) => ['company', companyId, 'certificates'] as const;

export function useCertificates(companyId: string) {
  return useQuery({
    queryKey: certificatesKey(companyId),
    retry: false,
    queryFn: async ({ signal }) => {
      // Search and review status filters need all pages because the API only accepts Pageable.
      const certificates = new Map<string, CertificateView>();
      for (let page = 0; page < 20; page++) {
        const { data } = await apiClient.get<PageResponse<CertificateView>>(path(companyId), {
          params: { page, size: 100, sort: 'createdAt,desc' }, signal,
        });
        data.content.forEach((item) => certificates.set(item.id, item));
        if (page + 1 >= data.totalPages) return [...certificates.values()];
      }
      throw new Error('Chưa thể tải đầy đủ danh sách chứng nhận.');
    },
  });
}

export function useSaveCertificate(companyId: string) {
  const client = useQueryClient();
  const queryKey = certificatesKey(companyId);
  return useMutation({
    onMutate: () => getSessionVersion(),
    mutationFn: async ({ id, input }: { id?: string; input: CertificateInput }) => {
      const url = id ? `${path(companyId)}/${id}/revisions` : path(companyId);
      return (await apiClient.post<CertificateView>(url, input)).data;
    },
    onSuccess: async (saved, { id }, session) => {
      if (session !== getSessionVersion()) return;
      await client.cancelQueries({ queryKey });
      if (session !== getSessionVersion()) return;
      client.setQueryData<CertificateView[]>(queryKey, (items = []) => id
        ? items.map((item) => item.id === id ? saved : item)
        : [saved, ...items.filter((item) => item.id !== saved.id)]);
      void client.invalidateQueries({ queryKey });
    },
    onError: (error, _, session) => {
      if (session === getSessionVersion() && [404, 409].includes(parseApiError(error).status)) {
        void client.invalidateQueries({ queryKey });
      }
    },
  });
}
