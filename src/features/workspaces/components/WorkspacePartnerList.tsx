import { getSessionVersion } from '@core/api/tokens';
import { useAuthStore } from '@core/auth/auth.store';
import { useUiStore } from '@core/ui/ui.store';
import { Badge } from '@shared/components/Badge';
import { ConfirmModal } from '@shared/components/ConfirmModal';
import { IconButton } from '@shared/components/IconButton';
import { Input } from '@shared/components/Input';
import { Select } from '@shared/components/Select';
import { Table, type TableColumn } from '@shared/components/Table';
import { useDebouncedValue } from '@shared/hooks/useDebouncedValue';
import { useServerPagination } from '@shared/hooks/useServerPagination';
import { formatDate } from '@shared/utils/format';
import { Ban, Check, RotateCcw, ShieldCheck, UserMinus, X } from 'lucide-react';
import { useRef, useState } from 'react';
import { useWorkspacePartnerMutation, type WorkspacePartnerAction } from '../api/useWorkspacePartnerMutation';
import { workspaceError } from '../api/workspace.errors';
import { useWorkspaceCompanyPage, useWorkspaceRequestPage } from '../api/workspace.queries';
import type { Workspace, WorkspaceIncomingRequest, WorkspacePartner, WorkspacePartnerStatusAction } from '../types';
import { WorkspaceQueryError } from './WorkspaceQueryError';

type PartnerRow = { kind: 'partner'; record: WorkspacePartner } | { kind: 'request'; record: WorkspaceIncomingRequest };
interface ActionPrompt { action: WorkspacePartnerAction; name: string; title: string; description: string; label: string; danger: boolean }
const statusLabels = { PENDING: 'Chờ duyệt', APPROVED: 'Đã duyệt', REJECTED: 'Từ chối', ACTIVE: 'Hoạt động', SUSPENDED: 'Tạm đình chỉ', LEFT: 'Đã gỡ' };
const actionLabels = { suspend: 'Tạm đình chỉ', remove: 'Gỡ đối tác', reactivate: 'Kích hoạt lại' };

export function WorkspacePartnerList({ workspace, companyId, mode = 'partners', embedded = false }: {
  workspace: Workspace; companyId: string; mode?: 'partners' | 'requests'; embedded?: boolean;
}) {
  const mutation = useWorkspacePartnerMutation(companyId, workspace.id);
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState('all');
  const tab = mode;
  const q = useDebouncedValue(search.trim());
  const [page, setPage] = useServerPagination({ tab, q: tab === 'partners' ? q : '', status: tab === 'partners' ? status : '' });
  const partners = useWorkspaceCompanyPage(companyId, workspace.id, { q, status: status === 'all' ? undefined : status, page }, tab === 'partners');
  const requests = useWorkspaceRequestPage(companyId, workspace.id, page, tab === 'requests');
  const query = tab === 'partners' ? partners : requests;
  const [prompt, setPrompt] = useState<ActionPrompt | null>(null);
  const lock = useRef(false);
  const pending = (requests.data?.content ?? []).filter((request) => request.status === 'PENDING');
  const filtered: PartnerRow[] = tab === 'requests'
    ? (requests.data?.content ?? []).map((record) => ({ kind: 'request', record }))
    : (partners.data?.content ?? []).map((record) => ({ kind: 'partner', record }));
  const totalPages = query.data?.totalPages ?? 0;
  const loading = query.isPending;
  const permissionsPath = `/workspaces/${workspace.id}/permissions`;

  const review = (request: WorkspaceIncomingRequest, approve: boolean) => setPrompt({
    action: { type: 'review', requestId: request.id, approve },
    name: request.name,
    title: approve ? 'Chấp nhận đối tác?' : 'Từ chối yêu cầu?',
    label: approve ? 'Chấp nhận' : 'Từ chối',
    danger: !approve,
    description: `${approve ? 'Cho phép' : 'Từ chối'} công ty ${request.name} tham gia ${workspace.name}.${request.message ? ` Lời nhắn: ${request.message}` : ''}`,
  });

  const changeStatus = (partner: WorkspacePartner, action: WorkspacePartnerStatusAction) => setPrompt({
    action: { type: 'status', workspaceCompanyId: partner.id, action },
    name: partner.name,
    title: `${actionLabels[action]}?`,
    label: actionLabels[action],
    danger: action !== 'reactivate',
    description: action === 'remove'
      ? `Gỡ ${partner.name} khỏi ${workspace.name} sẽ thu hồi nhân sự và giới hạn quyền hiện tại. Công ty muốn quay lại phải gửi yêu cầu tham gia mới.`
      : action === 'suspend'
        ? `Tạm đình chỉ ${partner.name} sẽ ngừng quyền truy cập của công ty trong không gian. Bạn có thể kích hoạt lại sau.`
        : `Khôi phục hoạt động của ${partner.name} trong ${workspace.name}.`,
  });

  const confirm = async () => {
    if (!prompt || lock.current) return;
    const action = prompt.action;
    const valid = action.type === 'review'
      ? pending.some((request) => request.id === action.requestId)
      : (partners.data?.content ?? []).some((partner) => partner.id === action.workspaceCompanyId && partner.company_id !== workspace.ownerCompanyId
        && (action.action === 'reactivate' ? partner.status === 'SUSPENDED' : action.action === 'suspend' ? partner.status === 'ACTIVE' : partner.status === 'ACTIVE' || partner.status === 'SUSPENDED'));
    if (!valid) {
      setPrompt(null);
      useUiStore.getState().toastError('Trạng thái đối tác hoặc yêu cầu đã thay đổi. Vui lòng kiểm tra lại danh sách.');
      return;
    }
    lock.current = true;
    const version = getSessionVersion();
    try {
      if (!await mutation.mutateAsync(action)) return;
      if (version !== getSessionVersion() || useAuthStore.getState().actor?.company?.companyId !== companyId) return;
      useUiStore.getState().toastSuccess(action.type === 'review'
        ? `Đã ${action.approve ? 'chấp nhận' : 'từ chối'} yêu cầu của ${prompt.name}.`
        : `Đã ${actionLabels[action.action].toLocaleLowerCase('vi')} ${prompt.name}.`);
      setPrompt(null);
    } catch (error) {
      if (version === getSessionVersion() && useAuthStore.getState().actor?.company?.companyId === companyId) {
        useUiStore.getState().toastError(workspaceError(error));
        setPrompt(null);
      }
    } finally {
      lock.current = false;
    }
  };

  const columns: TableColumn<PartnerRow>[] = [
    {
      key: 'name',
      title: 'Công ty',
      className: 'min-w-56',
      render: ({ record, kind }) => (
        <div>
          <p className="break-words font-semibold">{record.name}</p>
          {kind === 'request' && record.message && (
            <p className="mt-1 line-clamp-2 max-w-sm break-words text-xs text-on-surface-variant">{record.message}</p>
          )}
        </div>
      ),
    },
    {
      key: 'joined',
      title: 'Ngày tham gia',
      className: 'whitespace-nowrap',
      render: (row) => row.kind === 'partner' ? formatDate(row.record.joined_at) : '—',
    },
    {
      key: 'status',
      title: 'Trạng thái',
      className: 'whitespace-nowrap',
      render: ({ record }) => (
        <Badge variant={record.status === 'ACTIVE' ? 'success' : record.status === 'PENDING' ? 'warning' : 'neutral'}>
          {statusLabels[record.status as keyof typeof statusLabels] ?? 'Chưa xác định'}
        </Badge>
      ),
    },
    {
      key: 'actions',
      title: 'Thao tác',
      render: (row) => (
        <div className="flex flex-wrap items-center gap-1.5">
          {row.kind === 'request' ? row.record.status === 'PENDING' ? (
            <>
              <IconButton label="Duyệt yêu cầu" variant="neutral" type="button" disabled={mutation.isPending} onClick={() => review(row.record, true)}>
                <Check aria-hidden="true" />
              </IconButton>
              <IconButton label="Từ chối" variant="danger" type="button" disabled={mutation.isPending} onClick={() => review(row.record, false)}>
                <X aria-hidden="true" />
              </IconButton>
            </>
          ) : <span>—</span> : row.record.company_id === workspace.ownerCompanyId ? (
            <span className="text-xs text-on-surface-variant">Chủ không gian</span>
          ) : (
            <>
              {row.record.status === 'ACTIVE' && (
                <>
                  <IconButton label="Phân quyền" variant="neutral" to={permissionsPath}>
                    <ShieldCheck aria-hidden="true" />
                  </IconButton>
                  <IconButton label="Tạm đình chỉ" variant="danger" type="button" disabled={mutation.isPending} onClick={() => changeStatus(row.record, 'suspend')}>
                    <Ban aria-hidden="true" />
                  </IconButton>
                </>
              )}
              {row.record.status === 'SUSPENDED' && (
                <IconButton label="Kích hoạt lại" variant="neutral" type="button" disabled={mutation.isPending} onClick={() => changeStatus(row.record, 'reactivate')}>
                  <RotateCcw aria-hidden="true" />
                </IconButton>
              )}
              {row.record.status !== 'LEFT' && (
                <IconButton label="Gỡ đối tác" variant="danger" type="button" disabled={mutation.isPending} onClick={() => changeStatus(row.record, 'remove')}>
                  <UserMinus aria-hidden="true" />
                </IconButton>
              )}
            </>
          )}
        </div>
      ),
    },
  ];

  const containerClass = embedded
    ? 'p-5 sm:p-6'
    : 'rounded-md border border-outline-variant bg-surface-container-low p-4 sm:p-6';
  const heading = tab === 'partners' ? 'Công ty trong workspace' : 'Yêu cầu gia nhập';
  const countLabel = tab === 'partners'
    ? `${query.data?.totalElements ?? 0} đối tác`
    : `${query.data?.totalElements ?? 0} yêu cầu`;

  return (
    <div className={containerClass} aria-labelledby="workspace-partners-heading">
      <header className="mb-5 flex flex-wrap items-baseline gap-3">
        <h2 id="workspace-partners-heading" className="text-lg font-bold">{heading}</h2>
        <span role="status" className="text-sm text-on-surface-variant">{loading ? 'Đang tải…' : countLabel}</span>
      </header>
      {tab === 'partners' ? (
        <div className="mb-5 grid items-center gap-4 sm:grid-cols-[minmax(0,1fr)_210px]">
          <Input aria-label="Tìm công ty đối tác" type="search" maxLength={100} placeholder="Tìm theo tên công ty" value={search} onChange={(event) => { setSearch(event.target.value); }} className="min-h-11! py-2.5! text-sm!" />
          <Select aria-label="Trạng thái đối tác" value={status} placeholder="" onChange={(event) => { setStatus(event.target.value); setPage(0); }} options={[{ value: 'all', label: 'Trạng thái: Tất cả' }, ...Object.entries(statusLabels).filter(([value]) => ['ACTIVE', 'SUSPENDED', 'LEFT'].includes(value)).map(([value, label]) => ({ value, label }))]} className="min-h-11! py-2.5! text-sm!" />
        </div>
      ) : (
        <p className="mb-4 text-sm text-on-surface-variant">Lịch sử yêu cầu gia nhập. Chỉ yêu cầu đang chờ duyệt mới có thể được xử lý.</p>
      )}
      {query.isError ? <WorkspaceQueryError error={query.error} onRetry={() => void query.refetch()} /> : (
        <Table
          caption="Đối tác và yêu cầu tham gia workspace"
          columns={columns}
          dataSource={filtered}
          rowKey={(row) => `${row.kind}:${row.record.id}`}
          loading={loading}
          emptyText={tab === 'partners' ? 'Không có đối tác phù hợp.' : 'Chưa có yêu cầu gia nhập nào.'}
          pagination={{ page, totalPages, onPageChange: setPage }}
        />
      )}
      <ConfirmModal
        isOpen={Boolean(prompt)}
        title={prompt?.title ?? ''}
        description={prompt?.description ?? ''}
        confirmLabel={prompt?.label}
        variant={prompt?.danger ? 'danger' : 'primary'}
        isPending={mutation.isPending}
        onClose={() => { if (!lock.current) setPrompt(null); }}
        onConfirm={() => void confirm()}
      />
    </div>
  );
}
