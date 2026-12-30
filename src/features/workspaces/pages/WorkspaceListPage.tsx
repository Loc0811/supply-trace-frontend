import { useState } from 'react';
import { Plus, Search } from 'lucide-react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuthStore } from '@core/auth/auth.store';
import { Button } from '@shared/components/Button';
import { Badge } from '@shared/components/Badge';
import { Input } from '@shared/components/Input';
import { Pagination } from '@shared/components/Pagination';
import { Table, type TableColumn } from '@shared/components/Table';
import { useWorkspaceCompanyName, useWorkspaceList } from '../api/workspace.queries';
import { WorkspaceForm } from '../components/WorkspaceForm';
import { WorkspaceQueryError } from '../components/WorkspaceQueryError';
import type { Workspace } from '../types';

const searchable = (value: string) => value.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/g, 'd').replace(/Đ/g, 'D').toLowerCase();
const pageSize = 10;

export function WorkspaceListPage() {
  const actor = useAuthStore((state) => state.actor);
  const companyId = actor?.company?.companyId ?? '';
  const companyName = useWorkspaceCompanyName(companyId);
  const query = useWorkspaceList(companyId);
  const navigate = useNavigate();
  const [creating, setCreating] = useState(false);
  const [search, setSearch] = useState('');
  const [relation, setRelation] = useState('all');
  const [page, setPage] = useState(0);
  const items = query.data ?? [];
  const owned = items.filter((workspace) => workspace.ownerCompanyId === companyId).length;
  const filtered = items.filter((workspace) => (relation === 'all' || (workspace.ownerCompanyId === companyId ? 'owned' : 'partner') === relation)
    && searchable(`${workspace.name} ${workspace.ownerCompanyName}`).includes(searchable(search.trim())));
  const totalPages = Math.ceil(filtered.length / pageSize);
  const currentPage = Math.max(0, Math.min(page, totalPages - 1));
  const canCreate = actor?.bundles.includes('DISTRIBUTION');
  const columns: TableColumn<Workspace>[] = [
    { key: 'name', title: 'Workspace', className: 'min-w-60', render: (workspace) => <div className="max-w-96 py-2"><p className="break-words text-[15px] font-bold">{workspace.name}</p><p className="mt-2 line-clamp-2 break-words text-xs text-on-surface-variant">{workspace.description || 'Chưa có mô tả'}</p></div> },
    { key: 'owner', title: 'Công ty chủ quản', className: 'min-w-44', render: (workspace) => <p className="max-w-60 break-words">{workspace.ownerCompanyName}</p> },
    { key: 'relation', title: 'Quan hệ', className: 'whitespace-nowrap', render: (workspace) => workspace.ownerCompanyId === companyId ? 'Sở hữu' : 'Đối tác' },
    { key: 'status', title: 'Trạng thái', className: 'whitespace-nowrap', render: (workspace) => <Badge variant={workspace.status === 'ACTIVE' ? 'success' : 'neutral'}>{workspace.status === 'ACTIVE' ? 'Hoạt động' : workspace.status === 'CLOSING' ? 'Đang đóng' : workspace.status === 'ARCHIVED' ? 'Đã lưu trữ' : 'Chưa xác định'}</Badge> },
    { key: 'actions', title: 'Thao tác', className: 'min-w-36', render: (workspace) => actor?.workspaces.some((item) => item.id === workspace.id)
      ? <Link to={`/workspaces/${workspace.id}/overview`} className="inline-flex min-h-11 items-center text-xs font-bold text-link hover:underline">Mở workspace<span className="sr-only"> {workspace.name}</span></Link>
      : <span className="text-xs text-on-surface-variant">Chưa được cấp quyền truy cập</span> },
  ];
  return <div>
    <header className="mb-6 flex flex-wrap items-center justify-between gap-5">
      <div className="min-w-0"><h1 className="text-3xl font-bold">Không gian làm việc</h1><p className="mt-3 text-[15px] text-on-surface-variant">Các workspace công ty {companyName} đang sở hữu hoặc tham gia.</p></div>
      <div className="flex max-w-full flex-wrap gap-3">
        <Link to="/home/workspaces/find" className="inline-flex min-h-11 items-center justify-center rounded-md border border-outline-strong bg-surface-container-low px-5 text-sm font-bold hover:bg-surface">Tham gia không gian</Link>
        {canCreate && <Button className="min-h-11" onClick={() => setCreating(true)}><Plus size={18} aria-hidden="true" />Tạo không gian mới</Button>}
      </div>
    </header>
    <section aria-label="Danh sách không gian" className="rounded-md border border-outline-variant bg-surface-container-low p-4 sm:p-6">
      <div className="mb-5 flex flex-wrap items-center gap-4">
        <div className="relative min-w-0 grow basis-72">
          <Input type="search" value={search} onChange={(event) => { setSearch(event.target.value); setPage(0); }} aria-label="Tìm không gian đang tham gia" placeholder="Tìm theo tên workspace hoặc công ty chủ quản" className="min-h-11! py-2.5! ps-10 text-sm!" />
          <Search size={18} aria-hidden="true" className="pointer-events-none absolute left-3 top-3.5 text-on-surface-variant" />
        </div>
        <p role="status" className="text-sm text-on-surface-variant">{query.isPending ? 'Đang tải…' : query.isError ? 'Chưa có dữ liệu' : `${items.length} workspace`}</p>
      </div>
      <div role="group" aria-label="Quan hệ với không gian" className="mb-5 flex flex-wrap gap-1">
        {[{ value: 'all', label: 'Tất cả', count: items.length }, { value: 'owned', label: 'Sở hữu', count: owned }, { value: 'partner', label: 'Đối tác', count: items.length - owned }].map((tab) =>
          <button key={tab.value} type="button" aria-pressed={relation === tab.value} onClick={() => { setRelation(tab.value); setPage(0); }}
            className={`min-h-[38px] rounded-md px-4 text-sm ${relation === tab.value ? 'bg-primary-container font-bold text-link' : 'hover:bg-surface'}`}>{tab.label}{query.data && !query.isError ? ` (${tab.count})` : ''}</button>)}
      </div>
      {query.isError ? <WorkspaceQueryError error={query.error} onRetry={() => void query.refetch()} />
        : <><Table caption="Các không gian công ty đang tham gia" columns={columns} rowKey={(workspace) => workspace.id} dataSource={filtered.slice(currentPage * pageSize, (currentPage + 1) * pageSize)} loading={query.isPending}
          emptyText={items.length ? 'Không tìm thấy không gian phù hợp với bộ lọc.' : 'Công ty chưa tham gia không gian nào. Bạn có thể gửi yêu cầu tham gia hoặc tạo không gian mới nếu có gói Phân phối.'} />
          {!query.isPending && <div className="mt-5 flex flex-wrap items-center justify-between gap-3">
            <p role="status" className="text-[13px] text-on-surface-variant">{filtered.length ? `Hiển thị ${currentPage * pageSize + 1}–${Math.min((currentPage + 1) * pageSize, filtered.length)} trong ${filtered.length} workspace` : '0 workspace'}</p>
            <Pagination page={currentPage} totalPages={totalPages} onPageChange={setPage} />
          </div>}
        </>}
    </section>
    {creating && <WorkspaceForm key={companyId} companyId={companyId} companyName={companyName} onClose={() => setCreating(false)} onSaved={(workspace) => { setCreating(false); navigate(`/workspaces/${workspace.id}/overview`); }} />}
  </div>;
}
