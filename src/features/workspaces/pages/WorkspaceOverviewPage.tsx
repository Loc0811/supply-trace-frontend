import { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { useAuthStore } from '@core/auth/auth.store';
import { Button } from '@shared/components/Button';
import { Badge } from '@shared/components/Badge';
import { LoadingSpinner } from '@shared/components/LoadingSpinner';
import { useWorkspaceCompanyName, useWorkspaceList } from '../api/workspace.queries';
import { WorkspaceForm } from '../components/WorkspaceForm';
import { WorkspaceQueryError } from '../components/WorkspaceQueryError';

export function WorkspaceOverviewPage() {
  const { workspaceId } = useParams();
  const actor = useAuthStore((state) => state.actor);
  const companyId = actor?.company?.companyId ?? '';
  const companyName = useWorkspaceCompanyName(companyId);
  const query = useWorkspaceList(companyId);
  const [editing, setEditing] = useState(false);
  if (query.isPending) return <LoadingSpinner label="Đang tải thông tin không gian..." />;
  if (query.isError) return <WorkspaceQueryError error={query.error} onRetry={() => void query.refetch()} />;
  const workspace = query.data.find((item) => item.id === workspaceId);
  if (!workspace) return <div><p role="status" className="mb-4 text-sm text-on-surface-variant">Không gian không còn trong danh sách công ty đang tham gia.</p><Link to="/home/workspaces" className="text-sm font-bold text-link hover:underline">Quay lại danh sách không gian</Link></div>;
  return <div>
    <Link to="/home/workspaces" className="inline-flex min-h-11 items-center text-sm font-bold text-link hover:underline">Quay lại danh sách không gian</Link>
    <section aria-labelledby="workspace-heading" className="mt-5 rounded-md border border-outline-variant bg-surface-container-low p-6 sm:p-8">
      <div className="flex flex-wrap items-start justify-between gap-5">
        <div className="min-w-0 flex-1 basis-64"><h1 id="workspace-heading" className="break-words text-3xl font-bold">{workspace.name}</h1><p className="mt-3 break-all text-xs text-on-surface-variant">Mã không gian: {workspace.id}</p></div>
        <Badge variant={workspace.status === 'ACTIVE' ? 'success' : 'neutral'}>{workspace.status === 'ACTIVE' ? 'Hoạt động' : workspace.status === 'CLOSING' ? 'Đang đóng' : workspace.status === 'ARCHIVED' ? 'Đã lưu trữ' : 'Chưa xác định'}</Badge>
        {workspace.ownerCompanyId === companyId && actor?.bundles.includes('DISTRIBUTION') && <Button variant="secondary" className="min-h-11" onClick={() => setEditing(true)}>Chỉnh sửa</Button>}
      </div>
      <dl className="mt-7 grid gap-6 border-t border-outline-variant pt-6 sm:grid-cols-2">
        <div><dt className="text-sm text-on-surface-variant">Công ty chủ quản</dt><dd className="mt-2 break-words font-semibold">{workspace.ownerCompanyName}</dd></div>
        <div><dt className="text-sm text-on-surface-variant">Quan hệ</dt><dd className="mt-2 font-semibold">{workspace.ownerCompanyId === companyId ? 'Công ty sở hữu' : 'Công ty đối tác'}</dd></div>
        <div className="sm:col-span-2"><dt className="text-sm text-on-surface-variant">Mô tả</dt><dd className="mt-2 whitespace-pre-wrap break-words text-sm leading-6">{workspace.description || 'Chưa có mô tả.'}</dd></div>
      </dl>
    </section>
    {workspace.ownerCompanyId === companyId && actor?.bundles.includes('DISTRIBUTION') && <nav aria-label="Quản lý không gian" className="mt-6 flex flex-wrap gap-3">
      <Link to={`/workspaces/${workspace.id}/partners`} className="inline-flex min-h-11 items-center rounded-md border border-outline-strong bg-surface-container-low px-4 text-sm font-bold hover:bg-surface">Đối tác và thành viên</Link>
      <Link to={`/workspaces/${workspace.id}/permissions`} className="inline-flex min-h-11 items-center rounded-md border border-outline-strong bg-surface-container-low px-4 text-sm font-bold hover:bg-surface">Giới hạn quyền đối tác</Link>
    </nav>}
    {editing && <WorkspaceForm key={workspace.id} companyId={companyId} companyName={companyName} workspace={workspace} onClose={() => setEditing(false)} onSaved={() => setEditing(false)} />}
  </div>;
}
