import { Link, useParams } from 'react-router-dom';
import { useAuthStore } from '@core/auth/auth.store';
import { LoadingSpinner } from '@shared/components/LoadingSpinner';
import { useWorkspaceList } from '../api/workspace.queries';
import { PermissionCeilingEditor } from '../components/PermissionCeilingEditor';
import { WorkspaceQueryError } from '../components/WorkspaceQueryError';

export function WorkspaceCeilingPage() {
  const { workspaceId = '' } = useParams();
  const actor = useAuthStore((state) => state.actor);
  const canManageSettings = useAuthStore((state) => state.hasWorkspacePermission(workspaceId, 'WORKSPACE:settings.manage'));
  const companyId = actor?.company?.companyId ?? '';
  const query = useWorkspaceList(companyId);
  if (query.isPending) return <LoadingSpinner label="Đang tải không gian..." />;
  if (query.isError) return <WorkspaceQueryError error={query.error} onRetry={() => void query.refetch()} />;
  const workspace = query.data.find((item) => item.id === workspaceId);
  if (!workspace) return <p role="status" className="text-sm text-on-surface-variant">Không gian không còn trong danh sách công ty đang tham gia.</p>;
  return <div>
    <nav aria-label="Điều hướng không gian" className="mb-5 flex flex-wrap gap-3">
      <Link to={`/workspaces/${workspaceId}/overview`} className="inline-flex min-h-10 items-center rounded-md border border-outline-strong bg-surface-container-low px-4 text-sm font-bold hover:bg-surface">Thông tin không gian</Link>
      <Link to={`/workspaces/${workspaceId}/overview?tab=partners`} className="inline-flex min-h-10 items-center rounded-md border border-outline-strong bg-surface-container-low px-4 text-sm font-bold hover:bg-surface">Đối tác</Link>
    </nav>
    {workspace.ownerCompanyId !== companyId
      ? <p role="status" className="text-sm text-on-surface-variant">Chỉ công ty chủ quản được thay đổi giới hạn quyền đối tác.</p>
      : !actor?.bundles.includes('DISTRIBUTION')
        ? <p role="status" className="text-sm text-on-surface-variant">Công ty cần bật gói Phân phối để quản lý giới hạn quyền.</p>
        : !canManageSettings
          ? <p role="status" className="text-sm text-on-surface-variant">Bạn cần quyền Quản lý thiết lập không gian để thay đổi giới hạn quyền đối tác.</p>
          : <PermissionCeilingEditor key={workspaceId} workspace={workspace} companyId={companyId} />}
  </div>;
}
