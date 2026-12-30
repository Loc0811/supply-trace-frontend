import { Link, useParams } from 'react-router-dom';
import { useAuthStore } from '@core/auth/auth.store';
import { LoadingSpinner } from '@shared/components/LoadingSpinner';
import { useWorkspaceList } from '../api/workspace.queries';
import { WorkspacePartnerList } from '../components/WorkspacePartnerList';
import { WorkspaceQueryError } from '../components/WorkspaceQueryError';

export function WorkspacePartnersPage() {
  const { workspaceId = '' } = useParams();
  const actor = useAuthStore((state) => state.actor);
  const companyId = actor?.company?.companyId ?? '';
  const query = useWorkspaceList(companyId);
  if (query.isPending) return <LoadingSpinner label="Đang tải không gian..." />;
  if (query.isError) return <WorkspaceQueryError error={query.error} onRetry={() => void query.refetch()} />;
  const workspace = query.data.find((item) => item.id === workspaceId);
  if (!workspace) return <p role="status" className="text-sm text-on-surface-variant">Không gian không còn trong danh sách công ty đang tham gia.</p>;
  return <div>
    <Link to={`/workspaces/${workspaceId}/overview`} className="mb-5 inline-flex min-h-10 items-center rounded-md border border-outline-strong bg-surface-container-low px-4 text-sm font-bold hover:bg-surface">Thông tin không gian</Link>
    <header className="mb-6"><h1 className="text-3xl font-bold">Đối tác và thành viên</h1><p className="mt-3 text-[15px] text-on-surface-variant">{workspace.name} · Không gian do {workspace.ownerCompanyName} quản lý</p></header>
    <nav aria-label="Phạm vi quản lý không gian" className="mb-6 flex gap-6 rounded-md border border-outline-variant bg-surface-container-low px-6 text-[15px] font-bold">
      <button type="button" disabled title="Quản lý thành viên sẽ được bổ sung." className="min-h-12 cursor-not-allowed px-1 text-on-surface-variant disabled:opacity-60">Thành viên</button>
      <span aria-current="page" className="flex min-h-12 items-center border-b-2 border-primary px-1 text-link">Đối tác</span>
    </nav>
    {workspace.ownerCompanyId !== companyId
      ? <p role="status" className="text-sm text-on-surface-variant">Chỉ công ty chủ quản được quản lý đối tác và yêu cầu tham gia không gian.</p>
      : !actor?.bundles.includes('DISTRIBUTION')
        ? <p role="status" className="text-sm text-on-surface-variant">Công ty cần bật gói Phân phối để quản lý đối tác trong không gian.</p>
        : <WorkspacePartnerList key={workspaceId} workspace={workspace} companyId={companyId} />}
  </div>;
}
