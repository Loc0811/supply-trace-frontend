import { useAuthStore } from '@core/auth/auth.store';
import { Badge } from '@shared/components/Badge';
import { Button } from '@shared/components/Button';
import { IconButton } from '@shared/components/IconButton';
import { Input } from '@shared/components/Input';
import { Pagination } from '@shared/components/Pagination';
import { Table, type TableColumn } from '@shared/components/Table';
import { useDebouncedValue } from '@shared/hooks/useDebouncedValue';
import { useServerPagination } from '@shared/hooks/useServerPagination';
import { ExternalLink, Plus, Search } from 'lucide-react';
import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useWorkspaceCompanyName, useWorkspacePage } from '../api/workspace.queries';
import { WorkspaceForm } from '../components/WorkspaceForm';
import { WorkspaceQueryError } from '../components/WorkspaceQueryError';
import type { Workspace } from '../types';

const pageSize = 10;

export function WorkspaceListPage() {
  const actor = useAuthStore((state) => state.actor);
  const companyId = actor?.company?.companyId ?? '';
  const companyName = useWorkspaceCompanyName(companyId);
  const navigate = useNavigate();
  const [creating, setCreating] = useState(false);
  const [search, setSearch] = useState('');
  const [relation, setRelation] = useState('all');
  const q = useDebouncedValue(search.trim());
  const [page, setPage] = useServerPagination({ q, relation });
  const query = useWorkspacePage(companyId, { q, relation: relation === 'all' ? undefined : relation, page });
  const items = query.data?.content ?? [], filtered = items, total = query.data?.totalElements ?? 0;
  const totalPages = query.data?.totalPages ?? 0, currentPage = page;
  const canCreate = useAuthStore((state) => state.hasCompanyPermission('COMPANY:workspace.create'));
  const canJoin = useAuthStore((state) => state.hasCompanyPermission('COMPANY:workspace.join'));
  const columns: TableColumn<Workspace>[] = [
    { key: 'name', title: 'Workspace', className: 'min-w-60', render: (workspace) => <div className="max-w-96 py-2"><p className="break-words text-[15px] font-bold">{workspace.name}</p><p className="mt-2 line-clamp-2 break-words text-xs text-on-surface-variant">{workspace.description || 'Chưa có mô tả'}</p></div> },
    { key: 'owner', title: 'Công ty chủ quản', className: 'min-w-44', render: (workspace) => <p className="max-w-60 break-words">{workspace.ownerCompanyName}</p> },
    { key: 'relation', title: 'Quan hệ', className: 'whitespace-nowrap', render: (workspace) => workspace.ownerCompanyId === companyId ? 'Sở hữu' : 'Đối tác' },
    { key: 'status', title: 'Trạng thái', className: 'whitespace-nowrap', render: (workspace) => <Badge variant={workspace.status === 'ACTIVE' ? 'success' : 'neutral'}>{workspace.status === 'ACTIVE' ? 'Hoạt động' : workspace.status === 'CLOSING' ? 'Đang đóng' : workspace.status === 'ARCHIVED' ? 'Đã lưu trữ' : 'Chưa xác định'}</Badge> },
    { key: 'actions', title: 'Thao tác', className: "", render: (workspace) => actor?.workspaces.some((item) => item.id === workspace.id)
      ? <IconButton label={"Mở không gian"} variant={'neutral'} to={`/workspaces/${workspace.id}/overview`}><ExternalLink aria-hidden="true" /></IconButton>
      : <span className="text-xs text-on-surface-variant">Chưa được cấp quyền truy cập</span> },
  ];
  return <div>
    <header className="mb-6 flex flex-wrap items-center justify-between gap-5">
      <div className="min-w-0"><h1 className="text-3xl font-bold">Không gian làm việc</h1><p className="mt-3 text-[15px] text-on-surface-variant">Các workspace công ty {companyName} đang sở hữu hoặc tham gia.</p></div>
      <div className="flex max-w-full flex-wrap gap-3">
        {canJoin && <Link to="/home/workspaces/find" className="inline-flex min-h-11 items-center justify-center rounded-md border border-outline-strong bg-surface-container-low px-5 text-sm font-bold hover:bg-surface">Tham gia không gian</Link>}
        {canCreate && <Button className="min-h-11" onClick={() => setCreating(true)}><Plus size={18} aria-hidden="true" />Tạo không gian mới</Button>}
      </div>
    </header>
    <section aria-label="Danh sách không gian" className="rounded-md border border-outline-variant bg-surface-container-low p-4 sm:p-6">
      <div className="mb-5 flex flex-wrap items-center gap-4">
        <div className="relative min-w-0 grow basis-72">
          <Input type="search" maxLength={100} value={search} onChange={(event) => { setSearch(event.target.value); }} aria-label="Tìm không gian đang tham gia" placeholder="Tìm theo tên workspace hoặc công ty chủ quản" className="min-h-11! py-2.5! ps-10 text-sm!" />
          <Search size={18} aria-hidden="true" className="pointer-events-none absolute left-3 top-3.5 text-on-surface-variant" />
        </div>
        <p role="status" className="text-sm text-on-surface-variant">{query.isPending ? 'Đang tải…' : query.isError ? 'Chưa có dữ liệu' : `${total} workspace`}</p>
      </div>
      <div role="group" aria-label="Quan hệ với không gian" className="mb-5 flex flex-wrap gap-1">
        {[{ value: 'all', label: 'Tất cả', count: relation === 'all' ? total : undefined }, { value: 'owned', label: 'Sở hữu', count: relation === 'owned' ? total : undefined }, { value: 'partner', label: 'Đối tác', count: relation === 'partner' ? total : undefined }].map((tab) =>
          <button key={tab.value} type="button" aria-pressed={relation === tab.value} onClick={() => { setRelation(tab.value); setPage(0); }}
            className={`min-h-[38px] rounded-md px-4 text-sm ${relation === tab.value ? 'bg-primary-container font-bold text-link' : 'hover:bg-surface'}`}>{tab.label}{query.data && !query.isError && tab.count != null ? ` (${tab.count})` : ''}</button>)}
      </div>
      {query.isError ? <WorkspaceQueryError error={query.error} onRetry={() => void query.refetch()} />
        : <><Table caption="Các không gian công ty đang tham gia" columns={columns} rowKey={(workspace) => workspace.id} dataSource={filtered} loading={query.isPending}
          emptyText={q || relation !== 'all' ? 'Không tìm thấy không gian phù hợp với bộ lọc.' : 'Công ty chưa tham gia không gian nào. Bạn có thể gửi yêu cầu tham gia hoặc tạo không gian mới nếu có gói Phân phối.'} />
          {!query.isPending && <div className="mt-5 flex flex-wrap items-center justify-between gap-3">
            <p role="status" className="text-[13px] text-on-surface-variant">{total ? `Hiển thị ${currentPage * pageSize + 1}–${Math.min(currentPage * pageSize + items.length, total)} trong ${total} workspace` : '0 workspace'}</p>
            <Pagination page={currentPage} totalPages={totalPages} onPageChange={setPage} />
          </div>}
        </>}
    </section>
    {creating && <WorkspaceForm key={companyId} companyId={companyId} companyName={companyName} onClose={() => setCreating(false)} onSaved={(workspace) => { setCreating(false); navigate(`/workspaces/${workspace.id}/overview`); }} />}
  </div>;
}
