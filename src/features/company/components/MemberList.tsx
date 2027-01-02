import { useEffect, useId, useRef, useState } from 'react';
import { MoreHorizontal } from 'lucide-react';
import { Link } from 'react-router-dom';
import { getSessionVersion } from '@core/api/tokens';
import { useAuthStore } from '@core/auth/auth.store';
import { useUiStore } from '@core/ui/ui.store';
import { Avatar } from '@shared/components/Avatar';
import { ConfirmModal } from '@shared/components/ConfirmModal';
import { Badge } from '@shared/components/Badge';
import { Table, type TableColumn } from '@shared/components/Table';
import { formatDateTime } from '@shared/utils/format';
import { useCompanyMembers } from '../api/company.queries';
import { useCompanyMutation } from '../api/useCompanyMutation';
import { companyError } from '../api/company.errors';
import type { CompanyMember, OwnershipTransferView } from '../types';
import { CompanyStatus } from './CompanyStatus';
import { CompanyQueryError } from './CompanyQueryError';
import { MemberInfoDialog } from './MemberInfoDialog';
import { MemberRoleAssignment } from './MemberRoleAssignment';

function MemberActions({ name, disabled, onView, onRoles, onStatus, active, onTransfer, transferDisabled, transferHint }: {
  name: string; disabled: boolean; onView?: () => void; onRoles?: () => void; onStatus?: () => void; active: boolean;
  onTransfer?: () => void; transferDisabled: boolean; transferHint?: string;
}) {
  const id = useId();
  const panel = useRef<HTMLDivElement>(null);
  const [open, setOpen] = useState(false);
  const [position, setPosition] = useState({ left: 0, top: 0 });
  useEffect(() => {
    if (!open) return;
    panel.current?.querySelector<HTMLButtonElement>('button:not(:disabled)')?.focus({ preventScroll: true });
    const close = () => panel.current?.hidePopover();
    window.addEventListener('resize', close);
    window.addEventListener('scroll', close, true);
    return () => { window.removeEventListener('resize', close); window.removeEventListener('scroll', close, true); };
  }, [open]);
  const choose = (action?: () => void) => { panel.current?.hidePopover(); action?.(); };
  return <>
    <button type="button" aria-label={`Thao tác ${name}`} aria-expanded={open} popoverTarget={id} disabled={disabled}
      className="inline-grid size-11 place-items-center rounded-md hover:bg-surface disabled:opacity-60"
      onClick={(event) => {
        const rect = event.currentTarget.getBoundingClientRect();
        const height = [onView, onRoles, onStatus, onTransfer].filter(Boolean).length * 44 + 16;
        setPosition({ left: Math.max(8, Math.min(rect.right - 224, window.innerWidth - 232)), top: rect.bottom + height + 4 > window.innerHeight ? Math.max(8, rect.top - height - 4) : rect.bottom + 4 });
      }}><MoreHorizontal size={20} aria-hidden="true" /></button>
    <div id={id} ref={panel} popover="auto" onToggle={(event) => setOpen(event.newState === 'open')} style={position}
      className="fixed inset-auto m-0 hidden w-56 max-w-[calc(100vw-16px)] rounded-md border border-outline-variant bg-surface-container-low p-2 text-on-surface shadow-lg [&:popover-open]:block">
      {onView && <button type="button" onClick={() => choose(onView)} className="block min-h-11 w-full rounded-md px-3 text-left text-sm hover:bg-surface">Xem thông tin</button>}
      {onRoles && <button type="button" onClick={() => choose(onRoles)} className="block min-h-11 w-full rounded-md px-3 text-left text-sm hover:bg-surface">Đổi vai trò</button>}
      {onStatus && <button type="button" onClick={() => choose(onStatus)} className="block min-h-11 w-full rounded-md px-3 text-left text-sm hover:bg-surface">{active ? 'Đình chỉ' : 'Mở lại'}</button>}
      {onTransfer && <button type="button" disabled={transferDisabled} title={transferHint} onClick={() => choose(onTransfer)} className="block min-h-11 w-full whitespace-nowrap rounded-md px-3 text-left text-sm hover:bg-surface disabled:cursor-not-allowed disabled:opacity-60">Chuyển quyền sở hữu</button>}
    </div>
  </>;
}

export function MemberList({ companyId, ownerUserId, companyStatus, pendingTransfer, ownershipBusy, onTransferOwnership }: {
  companyId: string; ownerUserId: string; companyStatus: string; pendingTransfer?: OwnershipTransferView;
  ownershipBusy: boolean; onTransferOwnership: (member: CompanyMember) => void;
}) {
  const actor = useAuthStore((state) => state.actor);
  const canManageRoles = useAuthStore((state) => state.hasCompanyPermission('COMPANY:role.manage'));
  const userId = actor?.user.id;
  const isOwner = actor?.company?.owner && ownerUserId === userId;
  const [page, setPage] = useState(0);
  const [selected, setSelected] = useState<CompanyMember | null>(null);
  const [viewing, setViewing] = useState<CompanyMember | null>(null);
  const [assigning, setAssigning] = useState<CompanyMember | null>(null);
  const query = useCompanyMembers(companyId, page);
  const viewingMember = viewing ? (query.data?.content.find((m) => m.id === viewing.id) ?? viewing) : null;
  const mutation = useCompanyMutation(companyId);
  const columns: TableColumn<CompanyMember>[] = [
    { key: 'name', title: 'Nhân viên', className: 'min-w-56 max-w-80', render: (member) => <div className="flex items-start gap-3 break-words"><Avatar name={member.full_name} src={member.avatar_url} size="md" className="mt-0.5" /><div className="min-w-0"><p className="font-semibold">{member.full_name}{member.user_id === userId && <span className="ml-2 text-xs font-normal text-on-surface-variant">(Bạn)</span>}</p>{pendingTransfer?.toUserId === member.user_id && <Badge variant="warning" size="sm" className="mt-1">Chờ nhận quyền</Badge>}<p className="mt-1 break-all text-xs text-on-surface-variant">{member.email}</p></div></div> },
    { key: 'roles', title: 'Vai trò', className: 'min-w-36 max-w-60', render: (member) => member.roles?.length
      ? <ul className="space-y-1">{member.roles.map((role) => <li key={role.id} className={`break-words ${role.is_system_default ? 'font-semibold text-link' : ''}`}>{role.name}{role.status === 'INACTIVE' && <span className="ml-1 text-xs text-on-surface-variant">(Ngừng hoạt động)</span>}</li>)}</ul>
      : <span className="text-on-surface-variant">Chưa gán vai trò</span> },
    { key: 'status', title: 'Trạng thái', className: 'whitespace-nowrap', render: (member) => <CompanyStatus status={member.status} /> },
    { key: 'joined_at', title: 'Ngày tham gia', className: 'min-w-36', render: (member) => <span className="text-xs leading-6">{formatDateTime(member.joined_at)}</span> },
    { key: 'actions', title: 'Thao tác', align: 'right', className: 'whitespace-nowrap', render: (member) => {
      const canAssign = member.status === 'ACTIVE' && !member.left_at;
      const canChangeStatus = member.user_id !== ownerUserId && member.user_id !== userId && !member.left_at && ['ACTIVE', 'SUSPENDED'].includes(member.status);
      const canTransfer = isOwner && companyStatus === 'ACTIVE' && canAssign && member.user_id !== ownerUserId;
      return <MemberActions name={member.full_name} disabled={mutation.isPending} active={member.status === 'ACTIVE'}
        onView={() => setViewing(member)}
        onTransfer={canTransfer ? () => onTransferOwnership(member) : undefined} transferDisabled={ownershipBusy || Boolean(pendingTransfer)}
        transferHint={pendingTransfer ? 'Đang có yêu cầu chuyển quyền chờ duyệt' : ownershipBusy ? 'Đang tải hoặc xử lý yêu cầu chuyển quyền' : undefined}
        onRoles={canManageRoles && canAssign ? () => setAssigning(member) : undefined}
        onStatus={canChangeStatus ? () => { mutation.reset(); setSelected(member); } : undefined} />;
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
    <div className="mb-5 flex flex-wrap items-center justify-between gap-3"><h2 id="company-members-title" className="text-xl font-bold">Nhân viên</h2>{query.data && <span className="text-sm text-on-surface-variant">{query.data.totalElements} người</span>}{canManageRoles && <Link to="/home/members" className="ml-auto text-sm font-semibold text-link hover:underline">Quản lý vai trò →</Link>}</div>
    {query.isError && !query.isFetching ? <CompanyQueryError error={query.error} onRetry={() => void query.refetch()} /> : <Table caption="Nhân viên công ty" columns={columns} dataSource={query.data?.content ?? []} rowKey={(member) => member.id}
      loading={query.isPending || query.isFetching}
      emptyText="Chưa có nhân viên trong trang này." pagination={{ page, totalPages: query.data?.totalPages ?? 0, onPageChange: setPage }} />}
    <ConfirmModal isOpen={Boolean(selected)} title={selected?.status === 'ACTIVE' ? 'Đình chỉ nhân viên?' : 'Mở lại nhân viên?'}
      description={selected ? `${selected.full_name}: ${selected.status === 'ACTIVE' ? 'nhân viên sẽ mất quyền truy cập công ty cho đến khi được mở lại.' : 'khôi phục trạng thái hoạt động của nhân viên trong công ty.'}` : ''}
      confirmLabel={selected?.status === 'ACTIVE' ? 'Đình chỉ' : 'Mở lại'} variant={selected?.status === 'ACTIVE' ? 'danger' : 'primary'} isPending={mutation.isPending}
      onConfirm={confirm} onClose={() => setSelected(null)} />
    {viewingMember && <MemberInfoDialog key={viewingMember.id} member={viewingMember} isOwner={viewingMember.user_id === ownerUserId} isSelf={viewingMember.user_id === userId} pendingTransfer={pendingTransfer} onClose={() => setViewing(null)} />}
    {assigning && <MemberRoleAssignment key={assigning.id} companyId={companyId} member={assigning} isOwner={assigning.user_id === ownerUserId} onClose={() => setAssigning(null)} />}
  </section>;
}
