import { apiClient } from '@core/api/client';
import { parseApiError } from '@core/api/problem';
import { getSessionVersion } from '@core/api/tokens';
import { getCompanyFileDownloadUrl } from '@core/api/upload';
import type { PageResponse } from '@shared/types/common';
import type { ListQuery } from '@shared/utils/listQuery';
import { cleanQuery } from '@shared/utils/listQuery';
import { skipToken, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useEffect } from 'react';
import type { CertificateInput, CertificateView } from '../types';

const path = (companyId: string) => `/companies/${companyId}/certificates`;
const certificatesKey = (companyId: string) => ['company', companyId, 'certificates'] as const;

export function useCertificates(companyId: string, enabled = true) {
  return useQuery({
    queryKey: certificatesKey(companyId), enabled: !!companyId && enabled,
    retry: false,
    queryFn: async ({ signal }) => {
      // Complete list is retained for small certificate pickers and resuming an existing AI revision.
      const certificates = new Map<string, CertificateView>();
      for (let page = 0; page < 20; page++) {
        const { data } = await apiClient.get<PageResponse<CertificateView>>(path(companyId), {
          params: { page, size: 100 }, signal,
        });
        data.content.forEach((item) => certificates.set(item.id, item));
        if (page + 1 >= data.totalPages) return [...certificates.values()];
      }
      throw new Error('Chưa thể tải đầy đủ danh sách chứng nhận.');
    },
  });
}

function useCertificateMutation<T>(companyId: string, mutationFn: (change: T) => Promise<CertificateView>) {
  const client = useQueryClient();
  const queryKey = certificatesKey(companyId);
  return useMutation({
    onMutate: () => getSessionVersion(),
    mutationFn,
    onSuccess: async (saved, _, session) => {
      if (session !== getSessionVersion()) return;
      await client.cancelQueries({ queryKey });
      if (session !== getSessionVersion()) return;
      client.setQueryData([...queryKey, 'detail', saved.id], saved);
      client.setQueryData<CertificateView[]>(queryKey, (items = []) => items.some((item) => item.id === saved.id)
        ? items.map((item) => item.id === saved.id ? saved : item)
        : [saved, ...items]);
      void client.invalidateQueries({ queryKey });
    },
    onError: (error, _, session) => {
      if (session === getSessionVersion() && [404, 409].includes(parseApiError(error).status)) {
        void client.invalidateQueries({ queryKey });
      }
    },
  });
}

export function useSaveCertificate(companyId: string) {
  return useCertificateMutation(companyId, async ({ id, input }: { id?: string; input: CertificateInput }) => {
    const url = id ? `${path(companyId)}/${id}/revisions` : path(companyId);
    return (await apiClient.post<CertificateView>(url, input)).data;
  });
}

type CertificateAction =
  | { action: 'submit'; revisionId: string }
  | { action: 'approve' | 'reject'; revisionId: string; note: string }
  | { action: 'revoke'; revocationReason: string };

export function useCertificateAction(companyId: string, certificateId: string) {
  return useCertificateMutation(companyId, async (change: CertificateAction) => {
    const base = `${path(companyId)}/${certificateId}`;
    if (change.action === 'revoke') {
      return (await apiClient.post<CertificateView>(`${base}/revoke`, { revocationReason: change.revocationReason.trim() })).data;
    }
    const url = `${base}/revisions/${change.revisionId}/${change.action}`;
    const body = change.action === 'submit' ? undefined : { note: change.note.trim() || undefined };
    return (await apiClient.post<CertificateView>(url, body)).data;
  });
}

export async function certificateFileUrl(companyId: string, fileId: string, disposition: 'inline' | 'attachment' = 'inline') {
  const { downloadUrl } = await getCompanyFileDownloadUrl(companyId, fileId, disposition);
  const url = new URL(downloadUrl);
  if (!['http:', 'https:'].includes(url.protocol)) throw new Error('Đường dẫn tệp không hợp lệ.');
  return url.href;
}

export function useCertificatePdf(companyId: string, fileId: string) {
  return useQuery({
    queryKey: ['company', companyId, 'certificate-pdf', fileId],
    gcTime: 0,
    retry: false,
    queryFn: async ({ signal }) => {
      const url = await certificateFileUrl(companyId, fileId);
      // Fetch without credentials to build a local PDF preview.
      const response = await fetch(url, { credentials: 'omit', signal }).catch((error) => {
        if (signal.aborted) throw error;
        return null; // Cross-origin reads may be blocked even when direct download works.
      });
      if (!response) return null;
      // A storage 403 can mean the signed URL expired. Only the API decides access.
      if (!response.ok) throw new Error('Không tải được tệp từ kho lưu trữ.');
      const file = await response.blob();
      if (await file.slice(0, 5).text() !== '%PDF-') throw new Error('Tệp không đúng định dạng PDF.');
      return file.slice(0, file.size, 'application/pdf');
    },
  });
}

export function useCertificatePage(companyId: string, params: ListQuery & { scope?: string; sortDir?: string }) {
  return useQuery({ queryKey: [...certificatesKey(companyId), 'page', params], enabled: !!companyId, retry: false,
    queryFn: async ({ signal }) => (await apiClient.get<PageResponse<CertificateView>>(path(companyId), { params: cleanQuery({ page: 0, size: 10, ...params }), signal })).data,
  });
}

export function useCertificateSnapshot(companyId: string, certificate?: CertificateView) {
  const client = useQueryClient();
  useEffect(() => {
    if (certificate) client.setQueryData([...certificatesKey(companyId), 'detail', certificate.id], certificate);
  }, [client, companyId, certificate]);
  return useQuery({ queryKey: [...certificatesKey(companyId), 'detail', certificate?.id ?? ''], queryFn: skipToken, initialData: certificate });
}
