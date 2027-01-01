import { useEffect, useState } from 'react';
import { getSessionVersion } from '@core/api/tokens';
import { useUiStore } from '@core/ui/ui.store';
import { Button } from '@shared/components/Button';
import { ConfirmModal } from '@shared/components/ConfirmModal';
import { LoadingSpinner } from '@shared/components/LoadingSpinner';
import { Pagination } from '@shared/components/Pagination';
import { formatDateTime } from '@shared/utils/format';
import { useCompanyRequests } from '../api/company.queries';
import { useCompanyMutation } from '../api/useCompanyMutation';
import { companyError } from '../api/company.errors';
import type { CompanyJoinRequest } from '../types';
import { CompanyQueryError } from './CompanyQueryError';
import { MemberRoleAssignment } from './MemberRoleAssignment';

export function JoinRequestList({ companyId }: { companyId: string }) {
  const [page, setPage] = useState(0);
  const [selected, setSelected] = useState<{ request: CompanyJoinRequest; approve: boolean } | null>(null);
  const query = useCompanyRequests(companyId, page);
  const mutation = useCompanyMutation(companyId);
  const requests = query.data?.content.filter((request) => request.status === 'PENDING') ?? [];
  useEffect(() => {
    if (!query.isSuccess || query.isFetching) return;
    const lastPage = Math.max(0, query.data.totalPages - 1);
    if (page > lastPage) setPage(lastPage);
  }, [query.isSuccess, query.isFetching, query.data, page]);
  const confirm = () => {
    if (!selected || selected.approve || mutation.isPending) return;
    const version = getSessionVersion();
    mutation.mutate({ type: 'review', id: selected.request.id, approve: false }, {
      onSuccess: (current) => { if (current) useUiStore.getState().toastSuccess('Đã từ chối yêu cầu gia nhập.'); },
      onError: (error) => { if (version === getSessionVersion()) useUiStore.getState().toastError(companyError(error, 'Chưa thể xử lý yêu cầu. Vui lòng thử lại.')); },
      onSettled: () => setSelected(null),
    });
  };
  return <section className="min-w-0 rounded-md border border-outline-variant bg-surface-container-low p-4 sm:p-6" aria-labelledby="company-requests-title">
    <div className="mb-5 flex flex-wrap items-center justify-between gap-3"><h2 id="company-requests-title" className="text-xl font-bold">Yêu cầu gia nhập</h2>{query.data && <span className="text-sm text-on-surface-variant">{query.data.totalElements} yêu cầu</span>}</div>
    {query.isPending || query.isFetching ? <LoadingSpinner label="Đang tải yêu cầu..." /> : query.isError ? <CompanyQueryError error={query.error} onRetry={() => void query.refetch()} /> : <>
      {requests.length ? <ul className="divide-y divide-outline-variant">{requests.map((request) => <li key={request.id} className="py-5 first:pt-0">
        <p className="break-words font-semibold">{request.full_name}</p>
        <p className="mb-3 mt-2 text-xs text-on-surface-variant">{formatDateTime(request.created_at)}</p>
        <p className="mt-3 whitespace-pre-wrap break-words text-sm leading-6 text-on-surface-variant">{request.message || 'Không có lời nhắn.'}</p>
        <div className="mt-4 flex flex-wrap gap-2">
          <Button disabled={mutation.isPending} onClick={() => { mutation.reset(); setSelected({ request, approve: true }); }} aria-label={`Xét duyệt ${request.full_name}`}>Xét duyệt</Button>
          <Button variant="secondary" disabled={mutation.isPending} onClick={() => { mutation.reset(); setSelected({ request, approve: false }); }} aria-label={`Từ chối ${request.full_name}`}>Từ chối</Button>
        </div>
      </li>)}</ul> : <p role="status" className="py-8 text-sm text-on-surface-variant">Chưa có yêu cầu gia nhập nào đang chờ duyệt.</p>}
      <Pagination page={page} totalPages={query.data?.totalPages ?? 0} onPageChange={setPage} />
    </>}
    <ConfirmModal isOpen={Boolean(selected && !selected.approve)} title="Từ chối yêu cầu gia nhập?"
      description={selected ? `${selected.request.full_name}: yêu cầu này sẽ được đánh dấu đã từ chối.` : ''}
      confirmLabel="Từ chối" variant="danger" isPending={mutation.isPending}
      onConfirm={confirm} onClose={() => setSelected(null)} />
    {selected?.approve && <MemberRoleAssignment key={selected.request.id} companyId={companyId} request={selected.request} onClose={() => setSelected(null)} onReject={() => setSelected({ ...selected, approve: false })} />}
  </section>;
}
