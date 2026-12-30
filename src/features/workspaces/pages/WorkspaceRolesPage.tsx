import { useState } from 'react';
import { Plus } from 'lucide-react';
import { Link, useParams } from 'react-router-dom';
import { useAuthStore } from '@core/auth/auth.store';
import { Badge } from '@shared/components/Badge';
import { Button } from '@shared/components/Button';
import { LoadingSpinner } from '@shared/components/LoadingSpinner';
import { PageHeader } from '@shared/components/PageHeader';
import { useWorkspaceList } from '../api/workspace.queries';
import { useWorkspaceRoles } from '../api/workspaceRoles.api';
import { WorkspaceRoleEditor } from '../components/WorkspaceRoleEditor';
import { WorkspaceQueryError } from '../components/WorkspaceQueryError';
import type { Workspace } from '../types';

function WorkspaceRolesContent({ companyId, workspace }: { companyId: string; workspace: Workspace }) {
  const query = useWorkspaceRoles(companyId, workspace.id);
  const [selection, setSelection] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const selected = selection === 'new' ? null : query.data?.find((role) => role.id === selection) ?? query.data?.[0] ?? null;
  if (query.isPending) return <LoadingSpinner label="Đang tải vai trò không gian..." />;
  if (query.isError) return <WorkspaceQueryError error={query.error} onRetry={() => void query.refetch()} />;
  return <div className="grid min-w-0 items-start gap-6 xl:grid-cols-[300px_minmax(0,1fr)]">
    <section aria-labelledby="workspace-roles-title" className="min-w-0 rounded-md border border-outline-variant bg-surface-container-low p-5 sm:p-6">
      <h2 id="workspace-roles-title" className="mb-5 text-xl font-bold">Vai trò</h2>
      <Button className="mb-5 min-h-11 w-full" disabled={saving} onClick={() => setSelection('new')}><Plus size={18} aria-hidden="true" />Tạo vai trò mới</Button>
      {query.data.length ? <ul className="space-y-2">{query.data.map((role) => <li key={role.id}>
        <button type="button" aria-pressed={selected?.id === role.id} disabled={saving} onClick={() => setSelection(role.id)} className={`min-h-12 w-full break-words rounded-md px-3 py-3 text-left text-sm hover:bg-primary-container/60 disabled:cursor-wait ${selected?.id === role.id ? 'bg-primary-container font-bold text-link' : ''}`}>
          {role.name}{role.status === 'INACTIVE' && <span className="mt-2 block"><Badge>Ngừng hoạt động</Badge></span>}
        </button>
      </li>)}</ul> : <p role="status" className="text-sm text-on-surface-variant">Chưa có vai trò không gian. Tạo vai trò đầu tiên để cấu hình quyền.</p>}
    </section>
    <WorkspaceRoleEditor key={selected?.id ?? 'new'} companyId={companyId} workspace={workspace} role={selected} onSaved={setSelection} onCancel={() => setSelection(null)} onSavingChange={setSaving} />
  </div>;
}

export function WorkspaceRolesPage() {
  const { workspaceId = '' } = useParams();
  const companyId = useAuthStore((state) => state.actor?.company?.companyId) ?? '';
  const query = useWorkspaceList(companyId);
  if (query.isPending) return <LoadingSpinner label="Đang tải thông tin không gian..." />;
  if (query.isError) return <WorkspaceQueryError error={query.error} onRetry={() => void query.refetch()} />;
  const workspace = query.data.find((item) => item.id === workspaceId);
  if (!workspace) return <p role="status" className="text-sm text-on-surface-variant">Không gian không còn trong danh sách công ty đang tham gia.</p>;
  return <div>
    <nav aria-label="Điều hướng không gian" className="mb-5 flex flex-wrap gap-5 text-sm font-bold text-link">
      <Link to={`/workspaces/${workspaceId}/overview`} className="inline-flex min-h-10 items-center hover:underline">Thông tin không gian</Link>
      <Link to={`/workspaces/${workspaceId}/partners?tab=members`} className="inline-flex min-h-10 items-center hover:underline">Thành viên công ty</Link>
    </nav>
    <PageHeader title="Vai trò không gian" description={`${workspace.name} / Thiết lập vai trò và quyền của công ty trong không gian.`} />
    <WorkspaceRolesContent key={`${companyId}:${workspaceId}`} companyId={companyId} workspace={workspace} />
  </div>;
}
