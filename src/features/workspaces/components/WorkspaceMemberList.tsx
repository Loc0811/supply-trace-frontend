import { useRef, useState } from 'react';
import { Plus } from 'lucide-react';
import { Link } from 'react-router-dom';
import { useAuthStore } from '@core/auth/auth.store';
import { getSessionVersion } from '@core/api/tokens';
import { useUiStore } from '@core/ui/ui.store';
import { Badge } from '@shared/components/Badge';
import { Button } from '@shared/components/Button';
import { ConfirmModal } from '@shared/components/ConfirmModal';
import { Input } from '@shared/components/Input';
import { Select } from '@shared/components/Select';
import { Table, type TableColumn } from '@shared/components/Table';
import { normalizeSearchText } from '@shared/utils/search';
import { useWorkspaceMembers } from '../api/workspaceRoles.api';
import { useWorkspacePeopleMutation } from '../api/useWorkspacePeopleMutation';
import { workspaceError } from '../api/workspace.errors';
import type { WorkspaceMember } from '../types';
import { WorkspaceAddMember } from './WorkspaceAddMember';
import { WorkspaceMemberRoles } from './WorkspaceMemberRoles';
import { WorkspaceQueryError } from './WorkspaceQueryError';

export function WorkspaceMemberList({ companyId, workspaceId, companyName }: { companyId: string; workspaceId: string; companyName: string }) {
  const userId = useAuthStore((state) => state.actor?.user.id);
  const query = useWorkspaceMembers(companyId, workspaceId);
  const mutation = useWorkspacePeopleMutation(companyId, workspaceId);
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState('');
  const [page, setPage] = useState(0);
  const [adding, setAdding] = useState(false);
  const [assigning, setAssigning] = useState<WorkspaceMember | null>(null);
  const [removing, setRemoving] = useState<WorkspaceMember | null>(null);
  const lock = useRef(false);
  const members = query.data ?? [];
  const filtered = members.filter((member) => (!status || member.status === status)
    && normalizeSearchText(`${member.full_name} ${member.roles.map((role) => role.name).join(' ')}`).includes(normalizeSearchText(search)));
  const totalPages = Math.ceil(filtered.length / 10);
  const visiblePage = Math.min(page, Math.max(0, totalPages - 1));
  const remove = async () => {
    if (!removing || lock.current) return;
    lock.current = true;
    const version = getSessionVersion();
    try {
      const result = await mutation.mutateAsync({ type: 'remove', workspaceMembershipId: removing.id });
      if (!result.current) return;
      useUiStore.getState().toastSuccess('Đã gỡ nhân viên khỏi không gian.');
      setRemoving(null);
    } catch (error) {
      if (version === getSessionVersion() && useAuthStore.getState().actor?.company?.companyId === companyId) useUiStore.getState().toastError(workspaceError(error, 'Chưa thể gỡ nhân viên. Vui lòng thử lại.'));
    } finally { lock.current = false; }
  };
  const columns: TableColumn<WorkspaceMember>[] = [
    { key: 'name', title: 'Nhân viên', render: (member) => <span className="font-semibold">{member.full_name}{member.user_id === userId && <span className="ml-2 text-xs font-normal text-on-surface-variant">(Bạn)</span>}</span> },
    { key: 'roles', title: 'Vai trò trong workspace', render: (member) => member.roles.length ? <div className="flex flex-wrap gap-2">{member.roles.map((role) => <Badge key={role.id} variant={role.status === 'ACTIVE' ? 'neutral' : 'warning'}>{role.name}{role.status === 'INACTIVE' ? ' · Ngừng hoạt động' : ''}</Badge>)}</div> : <span className="text-on-surface-variant">Chưa gán vai trò</span> },
    { key: 'status', title: 'Trạng thái', render: (member) => <Badge variant={member.status === 'ACTIVE' ? 'success' : 'neutral'}>{member.status === 'ACTIVE' ? 'Hoạt động' : 'Đã gỡ'}</Badge> },
    { key: 'actions', title: 'Thao tác', render: (member) => member.status === 'ACTIVE' ? <div className="flex flex-wrap gap-x-4 gap-y-2"><button type="button" disabled={mutation.isPending} onClick={() => setAssigning(member)} className="min-h-10 text-left font-semibold text-link hover:underline">Gán vai trò</button><button type="button" disabled={mutation.isPending} onClick={() => setRemoving(member)} className="min-h-10 text-left font-semibold text-error hover:underline">Gỡ thành viên</button></div> : <span className="text-on-surface-variant">—</span> },
  ];
  return <section aria-labelledby="workspace-members-title" className="rounded-md border border-outline-variant bg-surface-container-low p-5 sm:p-6">
    <header className="mb-6 flex flex-wrap items-center justify-between gap-4"><h2 id="workspace-members-title" className="text-lg font-bold">Thành viên của {companyName}</h2><div className="flex flex-wrap items-center gap-4"><Link to={`/workspaces/${workspaceId}/roles`} className="text-sm font-bold text-link hover:underline">Vai trò không gian</Link><Button className="min-h-11" disabled={!query.isSuccess || query.isFetching || mutation.isPending} onClick={() => setAdding(true)}><Plus size={18} aria-hidden="true" />Thêm thành viên</Button></div></header>
    <div className="mb-6 grid items-center gap-4 sm:grid-cols-[minmax(0,1fr)_210px_auto]">
      <Input type="search" aria-label="Tìm thành viên" placeholder="Tìm theo tên hoặc vai trò" value={search} onChange={(event) => { setSearch(event.target.value); setPage(0); }} />
      <Select aria-label="Trạng thái thành viên" placeholder="" value={status} onChange={(event) => { setStatus(event.target.value); setPage(0); }} options={[{ value: '', label: 'Trạng thái: Tất cả' }, { value: 'ACTIVE', label: 'Hoạt động' }, { value: 'REVOKED', label: 'Đã gỡ' }]} />
      <p role="status" className="text-sm text-on-surface-variant">{filtered.length} thành viên</p>
    </div>
    {query.isError ? <WorkspaceQueryError error={query.error} onRetry={() => void query.refetch()} /> : <Table caption="Nhân sự của công ty trong không gian" columns={columns} dataSource={filtered.slice(visiblePage * 10, (visiblePage + 1) * 10)} rowKey={(member) => member.id} loading={query.isPending} emptyText="Chưa có thành viên phù hợp." pagination={{ page: visiblePage, totalPages, onPageChange: setPage }} />}
    {adding && <WorkspaceAddMember companyId={companyId} workspaceId={workspaceId} members={members} onClose={() => setAdding(false)} />}
    {assigning && <WorkspaceMemberRoles key={assigning.id} companyId={companyId} workspaceId={workspaceId} member={assigning} onClose={() => setAssigning(null)} />}
    <ConfirmModal isOpen={Boolean(removing)} title="Gỡ thành viên khỏi không gian?" description={`${removing?.full_name ?? ''} sẽ mất quyền truy cập qua các vai trò trong không gian này. Nhân viên vẫn thuộc công ty.`} confirmLabel="Gỡ thành viên" isPending={mutation.isPending} onConfirm={() => void remove()} onClose={() => setRemoving(null)} />
  </section>;
}
