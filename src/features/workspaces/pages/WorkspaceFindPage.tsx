import { useEffect, useRef, useState } from 'react';
import { ArrowLeft, Search } from 'lucide-react';
import { Link } from 'react-router-dom';
import { useAuthStore } from '@core/auth/auth.store';
import { getSessionVersion } from '@core/api/tokens';
import { useUiStore } from '@core/ui/ui.store';
import { Button } from '@shared/components/Button';
import { Input } from '@shared/components/Input';
import { LoadingSpinner } from '@shared/components/LoadingSpinner';
import { Pagination } from '@shared/components/Pagination';
import { useWorkspaceCompanyName, useWorkspaceDiscovery } from '../api/workspace.queries';
import { useWorkspaceAccessSync } from '../api/useWorkspaceAccessSync';
import { workspaceError } from '../api/workspace.errors';
import { WorkspaceJoinForm } from '../components/WorkspaceJoinForm';
import { WorkspaceDiscoveryCard } from '../components/WorkspaceDiscoveryCard';
import { WorkspaceInfoDialog } from '../components/WorkspaceInfoDialog';
import { WorkspaceQueryError } from '../components/WorkspaceQueryError';
import { WorkspaceSentRequests } from '../components/WorkspaceSentRequests';
import type { WorkspaceDiscoveryItem } from '../types';

type JoinTarget = Pick<WorkspaceDiscoveryItem, 'id' | 'name'> | null;

export function WorkspaceFindPage() {
  const actor = useAuthStore((state) => state.actor);
  const companyId = actor?.company?.companyId ?? '';
  const companyName = useWorkspaceCompanyName(companyId);
  const [draft, setDraft] = useState('');
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(0);
  const [requestsPage, setRequestsPage] = useState(0);
  const [requestsOpen, setRequestsOpen] = useState(false);
  const [joinTarget, setJoinTarget] = useState<JoinTarget>(null);
  const [selectedInfo, setSelectedInfo] = useState<WorkspaceDiscoveryItem | null>(null);
  const query = useWorkspaceDiscovery(companyId, search, page);
  const syncAccess = useWorkspaceAccessSync(companyId);
  const syncingCompany = useRef<string | null>(null);
  const attemptedAccessSync = useRef(new Set<string>());
  const items = query.data?.content ?? [];
  const info = items.find((item) => item.id === selectedInfo?.id) ?? selectedInfo;
  useEffect(() => {
    attemptedAccessSync.current.clear();
    setJoinTarget(null); setSelectedInfo(null); setPage(0); setRequestsPage(0); setRequestsOpen(false);
  }, [companyId]);
  useEffect(() => {
    if (query.data && page > Math.max(0, query.data.totalPages - 1)) setPage(Math.max(0, query.data.totalPages - 1));
  }, [query.data, page]);
  useEffect(() => {
    const missingAccess = query.data?.content.filter((item) => item.relation_status === 'ACTIVE'
      && !actor?.workspaces.some((workspace) => workspace.id === item.id)
      && !attemptedAccessSync.current.has(item.id)) ?? [];
    if (!missingAccess.length || query.isError || syncingCompany.current === companyId) return;
    missingAccess.forEach((item) => attemptedAccessSync.current.add(item.id));
    syncingCompany.current = companyId;
    const version = getSessionVersion();
    void syncAccess().catch((error: unknown) => {
      if (version === getSessionVersion() && useAuthStore.getState().actor?.company?.companyId === companyId) useUiStore.getState().toastError(workspaceError(error, 'Chưa thể đồng bộ quyền truy cập. Vui lòng tải lại yêu cầu đã gửi.'));
    }).finally(() => { if (syncingCompany.current === companyId) syncingCompany.current = null; });
  }, [query.data, query.isError, actor?.workspaces, companyId, syncAccess]);
  return <div>
    <Link to="/home/workspaces" className="mb-5 inline-flex min-h-10 items-center gap-2 rounded-md border border-outline-strong bg-surface-container-low px-4 text-sm font-bold hover:bg-surface"><ArrowLeft size={16} aria-hidden="true" />Quay lại</Link>
    <header className="mb-6 flex flex-wrap items-center justify-between gap-4">
      <div><h1 className="text-3xl font-bold">Tìm không gian làm việc</h1><p className="mt-3 text-[15px] text-on-surface-variant">Khám phá workspace phù hợp và gửi yêu cầu tham gia bằng công ty {companyName}.</p></div>
      <Button variant="secondary" className="min-h-11" aria-haspopup="dialog" aria-expanded={requestsOpen} aria-controls={requestsOpen ? 'workspace-sent-requests-dialog' : undefined}
        onClick={() => { setRequestsPage(0); setRequestsOpen(true); }}>Yêu cầu đã gửi</Button>
    </header>
    <form role="search" aria-label="Tìm kiếm không gian" onSubmit={(event) => {
      event.preventDefault();
      const value = draft.trim();
      setPage(0);
      setSearch(/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(value) ? value.toLowerCase() : value);
    }} className="grid min-w-0 gap-4 rounded-md border border-outline-variant bg-surface-container-low p-5 sm:grid-cols-[minmax(0,1fr)_138px]">
      <div className="relative min-w-0">
        <Input type="search" aria-label="Tên, mã workspace hoặc công ty chủ quản" placeholder="Nhập tên, mã workspace hoặc công ty chủ quản" value={draft} onChange={(event) => setDraft(event.target.value)} className="min-h-11! py-2.5! ps-11 text-sm!" />
        <Search size={18} aria-hidden="true" className="pointer-events-none absolute left-3.5 top-3.5 text-on-surface-variant" />
      </div>
      <Button type="submit" className="min-h-11">Tìm kiếm</Button>
    </form>
    <section aria-labelledby="workspace-featured-heading" className="mt-5">
      <div className="mb-6 flex flex-wrap items-center justify-between gap-2">
        <h2 id="workspace-featured-heading" className="text-xl font-bold">{search ? 'Kết quả tìm kiếm' : 'Không gian tiêu biểu'}</h2>
        <p role="status" className="text-[13px] text-on-surface-variant">{query.isPending ? 'Đang tải…' : query.isError ? 'Chưa tải được dữ liệu' : `${query.data.totalElements} không gian`}</p>
      </div>
      {query.isPending ? <LoadingSpinner label="Đang tìm không gian..." /> : query.isError ? <WorkspaceQueryError error={query.error} onRetry={() => void query.refetch()} />
        : <>{items.length ? <div className="grid min-w-0 gap-6 xl:grid-cols-2">
          {items.map((workspace) => <WorkspaceDiscoveryCard key={workspace.id} workspace={workspace} companyId={companyId} onView={() => setSelectedInfo(workspace)} onJoin={() => setJoinTarget(workspace)} />)}
        </div> : <p role="status" className="rounded-md border border-outline-variant bg-surface-container-low p-8 text-center text-sm text-on-surface-variant">{search ? 'Không tìm thấy không gian phù hợp.' : 'Chưa có không gian để khám phá.'}</p>}
          <Pagination page={page} totalPages={query.data.totalPages} onPageChange={setPage} />
        </>}
    </section>
    {requestsOpen && <WorkspaceSentRequests key={companyId} companyId={companyId} page={requestsPage} onPageChange={setRequestsPage} onClose={() => setRequestsOpen(false)} />}
    {info && <WorkspaceInfoDialog workspace={info} companyId={companyId} onClose={() => setSelectedInfo(null)} onJoin={() => { setJoinTarget(info); setSelectedInfo(null); }} />}
    {joinTarget && <WorkspaceJoinForm key={`${companyId}:${joinTarget.id}`} companyId={companyId} workspace={joinTarget} onSubmitted={() => setRequestsPage(0)} onClose={() => setJoinTarget(null)} />}
  </div>;
}
