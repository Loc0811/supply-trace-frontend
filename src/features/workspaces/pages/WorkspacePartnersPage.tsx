import { Link, useParams, useSearchParams } from 'react-router-dom';
import { useAuthStore } from '@core/auth/auth.store';
import { LoadingSpinner } from '@shared/components/LoadingSpinner';
import { useWorkspaceCompanyName, useWorkspaceList } from '../api/workspace.queries';
import { WorkspaceMemberList } from '../components/WorkspaceMemberList';
import { WorkspacePartnerList } from '../components/WorkspacePartnerList';
import { WorkspaceQueryError } from '../components/WorkspaceQueryError';

export function WorkspacePartnersPage() {
  const { workspaceId = '' } = useParams();
  const actor = useAuthStore((state) => state.actor);
  const companyId = actor?.company?.companyId ?? '';
  const companyName = useWorkspaceCompanyName(companyId);
  const [params] = useSearchParams();
  const tab = params.get('tab') === 'partners' ? 'partners' : 'members';
  const query = useWorkspaceList(companyId);
  if (query.isPending) return <LoadingSpinner label="Đang tải không gian..." />;
  if (query.isError) return <WorkspaceQueryError error={query.error} onRetry={() => void query.refetch()} />;
  const workspace = query.data.find((item) => item.id === workspaceId);
  if (!workspace) return <p role="status" className="text-sm text-on-surface-variant">Không gian không còn trong danh sách công ty đang tham gia.</p>;
  return <div>
    <Link to={`/workspaces/${workspaceId}/overview`} className="mb-5 inline-flex min-h-10 items-center rounded-md border border-outline-strong bg-surface-container-low px-4 text-sm font-bold hover:bg-surface">Thông tin không gian</Link>
    <header className="mb-6"><h1 className="text-3xl font-bold">Đối tác và thành viên</h1><p className="mt-3 text-[15px] text-on-surface-variant">{workspace.name} · Không gian do {workspace.ownerCompanyName} quản lý</p></header>
    <nav aria-label="Phạm vi quản lý không gian" className="mb-6 flex gap-6 rounded-md border border-outline-variant bg-surface-container-low px-6 text-[15px] font-bold">
      {([{ key: 'members', label: 'Thành viên' }, { key: 'partners', label: 'Đối tác' }] as const).map((item) => <Link key={item.key} to={`?tab=${item.key}`} aria-current={tab === item.key ? 'page' : undefined}
        className={`flex min-h-12 items-center border-b-2 px-1 ${tab === item.key ? 'border-primary text-link' : 'border-transparent text-on-surface-variant hover:text-on-surface'}`}>{item.label}</Link>)}
    </nav>
    {tab === 'members' ? <WorkspaceMemberList key={`${companyId}:${workspaceId}`} companyId={companyId} workspaceId={workspaceId} companyName={companyName} /> : workspace.ownerCompanyId !== companyId
      ? <p role="status" className="text-sm text-on-surface-variant">Chỉ công ty chủ quản được quản lý đối tác và yêu cầu tham gia không gian.</p>
      : !actor?.bundles.includes('DISTRIBUTION')
        ? <p role="status" className="text-sm text-on-surface-variant">Công ty cần bật gói Phân phối để quản lý đối tác trong không gian.</p>
        : <WorkspacePartnerList key={workspaceId} workspace={workspace} companyId={companyId} />}
  </div>;
}
