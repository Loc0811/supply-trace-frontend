import { useState } from 'react';
import { getSessionVersion } from '@core/api/tokens';
import { useAuthStore } from '@core/auth/auth.store';
import { useUiStore } from '@core/ui/ui.store';
import { Button } from '@shared/components/Button';
import { ConfirmModal } from '@shared/components/ConfirmModal';
import { Table, type TableColumn } from '@shared/components/Table';
import { formatDateTime } from '@shared/utils/format';
import { useCompanyMembers } from '../api/company.queries';
import { useCompanyMutation } from '../api/useCompanyMutation';
import { companyError } from '../api/company.errors';
import type { CompanyMember } from '../types';
import { CompanyStatus } from './CompanyStatus';
import { CompanyQueryError } from './CompanyQueryError';

export function MemberList({ companyId, ownerUserId }: { companyId: string; ownerUserId: string }) {
  const userId = useAuthStore((state) => state.actor?.user.id);
  const [page, setPage] = useState(0);
  const [selected, setSelected] = useState<CompanyMember | null>(null);
  const query = useCompanyMembers(companyId, page);
  const mutation = useCompanyMutation(companyId);
  const columns: TableColumn<CompanyMember>[] = [
    { key: 'name', title: 'Nhân viên', className: 'min-w-48 max-w-72', render: (member) => <div className="break-words"><p className="font-semibold">{member.full_name}{member.user_id === userId && <span className="ml-2 text-xs font-normal text-on-surface-variant">(Bạn)</span>}</p><p className="mt-1 break-all text-xs text-on-surface-variant">{member.email}</p>{member.user_id === ownerUserId && <p className="mt-1 text-xs font-semibold text-link">Chủ sở hữu</p>}</div> },
    { key: 'status', title: 'Trạng thái', className: 'whitespace-nowrap', render: (member) => <CompanyStatus status={member.status} /> },
    { key: 'dates', title: 'Ngày tham gia / rời', className: 'min-w-36', render: (member) => <div className="text-xs leading-6"><p>{formatDateTime(member.joined_at)}</p>{member.left_at && <p className="text-on-surface-variant">Rời: {formatDateTime(member.left_at)}</p>}</div> },
    { key: 'actions', title: 'Thao tác', align: 'right', className: 'whitespace-nowrap', render: (member) => {
      if (member.user_id === ownerUserId || member.user_id === userId || member.left_at || !['ACTIVE', 'SUSPENDED'].includes(member.status)) return <span className="text-on-surface-variant">—</span>;
      return <Button variant="secondary" disabled={mutation.isPending} onClick={() => { mutation.reset(); setSelected(member); }} aria-label={`${member.status === 'ACTIVE' ? 'Đình chỉ' : 'Mở lại'} ${member.full_name}`}>{member.status === 'ACTIVE' ? 'Đình chỉ' : 'Mở lại'}</Button>;
    } },
  ];
  const confirm = () => {
    if (!selected || mutation.isPending) return;
    const version = getSessionVersion();
    mutation.mutate({ type: 'member', id: selected.id, active: selected.status !== 'ACTIVE' }, {
      onSuccess: (current) => { if (current) useUiStore.getState().toastSuccess(`Đã ${selected.status === 'ACTIVE' ? 'đình chỉ' : 'mở lại'} nhân viên.`); },
      onError: (error) => { if (version === getSessionVersion()) useUiStore.getState().toastError(companyError(error, 'Chưa thể thay đổi trạng thái nhân viên. Vui lòng thử lại.')); },
      onSettled: () => setSelected(null),
    });
  };
  return <section className="min-w-0 rounded-md border border-outline-variant bg-surface-container-low p-4 sm:p-6" aria-labelledby="company-members-title">
    <div className="mb-5 flex flex-wrap items-center justify-between gap-3"><h2 id="company-members-title" className="text-xl font-bold">Nhân viên</h2>{query.data && <span className="text-sm text-on-surface-variant">{query.data.totalElements} người</span>}</div>
    {query.isError && !query.isFetching ? <CompanyQueryError error={query.error} onRetry={() => void query.refetch()} /> : <Table caption="Nhân viên công ty" columns={columns} dataSource={query.data?.content ?? []} rowKey={(member) => member.id}
      loading={query.isPending || query.isFetching}
      emptyText="Chưa có nhân viên trong trang này." pagination={{ page, totalPages: query.data?.totalPages ?? 0, onPageChange: setPage }} />}
    <ConfirmModal isOpen={Boolean(selected)} title={selected?.status === 'ACTIVE' ? 'Đình chỉ nhân viên?' : 'Mở lại nhân viên?'}
      description={selected ? `${selected.full_name}: ${selected.status === 'ACTIVE' ? 'nhân viên sẽ mất quyền truy cập công ty cho đến khi được mở lại.' : 'khôi phục trạng thái hoạt động của nhân viên trong công ty.'}` : ''}
      confirmLabel={selected?.status === 'ACTIVE' ? 'Đình chỉ' : 'Mở lại'} variant={selected?.status === 'ACTIVE' ? 'danger' : 'primary'} isPending={mutation.isPending}
      onConfirm={confirm} onClose={() => setSelected(null)} />
  </section>;
}
