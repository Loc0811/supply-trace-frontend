import { getSessionVersion } from '@core/api/tokens';
import { useAuthStore } from '@core/auth/auth.store';
import { useUiStore } from '@core/ui/ui.store';
import { Avatar } from '@shared/components/Avatar';
import { Badge } from '@shared/components/Badge';
import { Button } from '@shared/components/Button';
import { ConfirmModal } from '@shared/components/ConfirmModal';
import { IconButton } from '@shared/components/IconButton';
import { Input } from '@shared/components/Input';
import { Select } from '@shared/components/Select';
import { Table, type TableColumn } from '@shared/components/Table';
import { useDebouncedValue } from '@shared/hooks/useDebouncedValue';
import { useServerPagination } from '@shared/hooks/useServerPagination';
import { Plus, UserCog, UserMinus } from 'lucide-react';
import { useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { useWorkspacePeopleMutation } from '../api/useWorkspacePeopleMutation';
import { workspaceError } from '../api/workspace.errors';
import { useWorkspaceMemberPage } from '../api/workspaceRoles.api';
import type { WorkspaceMember } from '../types';
import { WorkspaceAddMember } from './WorkspaceAddMember';
import { WorkspaceMemberRoles } from './WorkspaceMemberRoles';
import { WorkspaceQueryError } from './WorkspaceQueryError';

export function WorkspaceMemberList({ companyId, workspaceId, companyName, embedded = false }: {
  companyId: string; workspaceId: string; companyName: string; embedded?: boolean;
}) {
  const userId = useAuthStore((state) => state.actor?.user.id);
  const mutation = useWorkspacePeopleMutation(companyId, workspaceId);
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState('');
  const [adding, setAdding] = useState(false);
  const [assigning, setAssigning] = useState<WorkspaceMember | null>(null);
  const [removing, setRemoving] = useState<WorkspaceMember | null>(null);
  const lock = useRef(false);
  const q = useDebouncedValue(search.trim());
  const [page, setPage] = useServerPagination({ q, status });
  const query = useWorkspaceMemberPage(companyId, workspaceId, { q, status: status || undefined, page });
  const members = query.data?.content ?? [];
  const totalPages = query.data?.totalPages ?? 0;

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
      if (version === getSessionVersion() && useAuthStore.getState().actor?.company?.companyId === companyId) {
        useUiStore.getState().toastError(workspaceError(error, 'Chưa thể gỡ nhân viên. Vui lòng thử lại.'));
      }
    } finally {
      lock.current = false;
    }
  };

  const columns: TableColumn<WorkspaceMember>[] = [
    {
      key: 'name',
      title: 'Nhân viên',
      render: (member) => (
        <div className="flex items-center gap-2.5">
          <Avatar name={member.full_name} src={member.avatar_url} size="sm" />
          <span className="font-semibold">
            {member.full_name}
            {member.user_id === userId && <span className="ml-2 text-xs font-normal text-on-surface-variant">(Bạn)</span>}
          </span>
        </div>
      ),
    },
    {
      key: 'roles',
      title: 'Vai trò trong workspace',
      render: (member) => member.roles.length
        ? (
          <div className="flex flex-wrap gap-2">
            {member.roles.map((role) => (
              <Badge key={role.id} variant={role.status === 'ACTIVE' ? 'neutral' : 'warning'}>
                {role.name}{role.status === 'INACTIVE' ? ' · Ngừng hoạt động' : ''}
              </Badge>
            ))}
          </div>
        )
        : <span className="text-on-surface-variant">Chưa gán vai trò</span>,
    },
    {
      key: 'status',
      title: 'Trạng thái',
      render: (member) => <Badge variant={member.status === 'ACTIVE' ? 'success' : 'neutral'}>{member.status === 'ACTIVE' ? 'Hoạt động' : 'Đã gỡ'}</Badge>,
    },
    {
      key: 'actions',
      title: 'Thao tác',
      render: (member) => member.status === 'ACTIVE'
        ? (
          <div className="flex flex-wrap gap-1">
            <IconButton label="Gán vai trò" variant="neutral" type="button" disabled={mutation.isPending} onClick={() => setAssigning(member)}>
              <UserCog aria-hidden="true" />
            </IconButton>
            <IconButton label="Gỡ thành viên" variant="danger" type="button" disabled={mutation.isPending} onClick={() => setRemoving(member)}>
              <UserMinus aria-hidden="true" />
            </IconButton>
          </div>
        )
        : <span className="text-on-surface-variant">—</span>,
    },
  ];

  const containerClass = embedded
    ? 'p-5 sm:p-6'
    : 'rounded-md border border-outline-variant bg-surface-container-low p-5 sm:p-6';

  return (
    <div aria-labelledby="workspace-members-title" className={containerClass}>
      <header className="mb-5 flex flex-wrap items-center justify-between gap-4">
        <div className="flex flex-wrap items-baseline gap-3">
          <h2 id="workspace-members-title" className="text-lg font-bold">Thành viên của {companyName}</h2>
          <span role="status" className="text-sm text-on-surface-variant">
            {query.isPending ? 'Đang tải…' : `${query.data?.totalElements ?? 0} thành viên`}
          </span>
        </div>
        <div className="flex flex-wrap items-center gap-4">
          <Link to={`/workspaces/${workspaceId}/roles`} className="text-sm font-semibold text-link hover:underline">
            Vai trò không gian →
          </Link>
          <Button className="min-h-11" disabled={!query.isSuccess || query.isFetching || mutation.isPending} onClick={() => setAdding(true)}>
            <Plus size={18} aria-hidden="true" />Thêm thành viên
          </Button>
        </div>
      </header>
      <div className="mb-5 grid items-center gap-4 sm:grid-cols-[minmax(0,1fr)_210px]">
        <Input type="search" maxLength={100} aria-label="Tìm thành viên" placeholder="Tìm theo tên hoặc vai trò" value={search} onChange={(event) => { setSearch(event.target.value); }} />
        <Select aria-label="Trạng thái thành viên" placeholder="" value={status} onChange={(event) => { setStatus(event.target.value); setPage(0); }} options={[{ value: '', label: 'Trạng thái: Tất cả' }, { value: 'ACTIVE', label: 'Hoạt động' }, { value: 'REVOKED', label: 'Đã gỡ' }]} />
      </div>
      {query.isError ? <WorkspaceQueryError error={query.error} onRetry={() => void query.refetch()} /> : (
        <Table
          caption="Nhân sự của công ty trong không gian"
          columns={columns}
          dataSource={members}
          rowKey={(member) => member.id}
          loading={query.isPending}
          emptyText="Chưa có thành viên phù hợp."
          pagination={{ page, totalPages, onPageChange: setPage }}
        />
      )}
      {adding && <WorkspaceAddMember companyId={companyId} workspaceId={workspaceId} onClose={() => setAdding(false)} />}
      {assigning && <WorkspaceMemberRoles key={assigning.id} companyId={companyId} workspaceId={workspaceId} member={assigning} onClose={() => setAssigning(null)} />}
      <ConfirmModal
        isOpen={Boolean(removing)}
        title="Gỡ thành viên khỏi không gian?"
        description={`${removing?.full_name ?? ''} sẽ mất quyền truy cập qua các vai trò trong không gian này. Nhân viên vẫn thuộc công ty.`}
        confirmLabel="Gỡ thành viên"
        isPending={mutation.isPending}
        onConfirm={() => void remove()}
        onClose={() => setRemoving(null)}
      />
    </div>
  );
}
