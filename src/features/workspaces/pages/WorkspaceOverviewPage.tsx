import { useAuthStore } from '@core/auth/auth.store';
import { Badge } from '@shared/components/Badge';
import { Button } from '@shared/components/Button';
import { LoadingSpinner } from '@shared/components/LoadingSpinner';
import { useId, useState } from 'react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import { useWorkspaceCompanyName, useWorkspaceList } from '../api/workspace.queries';
import { WorkspaceForm } from '../components/WorkspaceForm';
import { WorkspaceMemberList } from '../components/WorkspaceMemberList';
import { WorkspacePartnerList } from '../components/WorkspacePartnerList';
import { WorkspaceQueryError } from '../components/WorkspaceQueryError';

const tabs = [{ key: 'members', label: 'Thành viên' }, { key: 'partners', label: 'Đối tác' }] as const;

export function WorkspaceOverviewPage() {
  const { workspaceId = '' } = useParams();
  const [params, setParams] = useSearchParams();
  const tabId = useId();
  const actor = useAuthStore((state) => state.actor);
  const canManageSettings = useAuthStore((state) => state.hasWorkspacePermission(workspaceId, 'WORKSPACE:settings.manage'));
  const canManageMembers = useAuthStore((state) => state.hasCompanyPermission('COMPANY:workspace.join'));
  const companyId = actor?.company?.companyId ?? '';
  const companyName = useWorkspaceCompanyName(companyId);
  const query = useWorkspaceList(companyId);
  const [editing, setEditing] = useState(false);
  if (query.isPending) return <LoadingSpinner label="Đang tải thông tin không gian..." />;
  if (query.isError) return <WorkspaceQueryError error={query.error} onRetry={() => void query.refetch()} />;
  const workspace = query.data.find((item) => item.id === workspaceId);
  if (!workspace) return <div><p role="status" className="mb-4 text-sm text-on-surface-variant">Không gian không còn trong danh sách công ty đang tham gia.</p><Link to="/home/workspaces" className="text-sm font-bold text-link hover:underline">Quay lại danh sách không gian</Link></div>;
  const isOwner = workspace.ownerCompanyId === companyId;
  const canManage = isOwner && Boolean(actor?.bundles.includes('DISTRIBUTION')) && canManageSettings;
  const tab = params.get('tab') === 'partners' ? 'partners' : 'members';
  const changeTab = (nextTab: 'members' | 'partners') => {
    const next = new URLSearchParams(params);
    next.set('tab', nextTab);
    setParams(next, { replace: true });
  };
  const members = canManageMembers
    ? <WorkspaceMemberList key={companyId + ':' + workspaceId} companyId={companyId} workspaceId={workspaceId} companyName={companyName} />
    : <p role="status" className="rounded-md border border-outline-variant bg-surface-container-low p-6 text-sm text-on-surface-variant">Bạn cần quyền Gia nhập và quản lý nhân sự không gian để quản lý thành viên của công ty tại đây.</p>;
  return <div>
    <Link to="/home/workspaces" className="inline-flex min-h-11 items-center text-sm font-bold text-link hover:underline">Quay lại danh sách không gian</Link>
    <section aria-labelledby="workspace-heading" className="mt-5 rounded-md border border-outline-variant bg-surface-container-low p-6 sm:p-8">
      <div className="flex flex-wrap items-start justify-between gap-5">
        <div className="min-w-0 flex-1 basis-64"><h1 id="workspace-heading" className="break-words text-3xl font-bold">{workspace.name}</h1><p className="mt-3 break-all text-xs text-on-surface-variant">Mã không gian: {workspace.id}</p></div>
        <Badge variant={workspace.status === 'ACTIVE' ? 'success' : 'neutral'}>{workspace.status === 'ACTIVE' ? 'Hoạt động' : workspace.status === 'CLOSING' ? 'Đang đóng' : workspace.status === 'ARCHIVED' ? 'Đã lưu trữ' : 'Chưa xác định'}</Badge>
        {canManage && <>
          <Link to={'/workspaces/' + workspace.id + '/permissions'} className="inline-flex min-h-11 items-center rounded-md border border-outline-strong px-4 text-sm font-bold hover:bg-surface">Giới hạn quyền đối tác</Link>
          <Button variant="secondary" className="min-h-11" onClick={() => setEditing(true)}>Chỉnh sửa</Button>
        </>}
      </div>
      <dl className="mt-7 grid gap-6 border-t border-outline-variant pt-6 sm:grid-cols-2">
        <div><dt className="text-sm text-on-surface-variant">Công ty chủ quản</dt><dd className="mt-2 break-words font-semibold">{workspace.ownerCompanyName}</dd></div>
        <div><dt className="text-sm text-on-surface-variant">Quan hệ</dt><dd className="mt-2 font-semibold">{workspace.ownerCompanyId === companyId ? 'Công ty sở hữu' : 'Công ty đối tác'}</dd></div>
        <div className="sm:col-span-2"><dt className="text-sm text-on-surface-variant">Mô tả</dt><dd className="mt-2 whitespace-pre-wrap break-words text-sm leading-6">{workspace.description || 'Chưa có mô tả.'}</dd></div>
      </dl>
    </section>
    <div className="mt-6">
      {isOwner ? <>
        <nav role="tablist" aria-label="Thành viên và đối tác" className="mb-6 flex gap-6 rounded-md border border-outline-variant bg-surface-container-low px-6">
          {tabs.map((item, index) => <button key={item.key} type="button" role="tab" id={tabId + '-tab-' + item.key}
            aria-selected={tab === item.key} aria-controls={tabId + '-panel-' + item.key} tabIndex={tab === item.key ? 0 : -1}
            onClick={() => changeTab(item.key)} onKeyDown={(event) => {
              const next = event.key === 'ArrowRight' ? (index + 1) % tabs.length : event.key === 'ArrowLeft' ? (index + tabs.length - 1) % tabs.length
                : event.key === 'Home' ? 0 : event.key === 'End' ? tabs.length - 1 : null;
              if (next === null) return;
              event.preventDefault();
              changeTab(tabs[next].key);
              document.getElementById(tabId + '-tab-' + tabs[next].key)?.focus();
            }} className="flex min-h-12 items-center border-b-2 border-transparent px-1 text-[15px] font-bold text-on-surface-variant hover:text-link aria-selected:border-primary aria-selected:text-link">
            {item.label}
          </button>)}
        </nav>
        {tabs.map((item) => <div key={item.key} role="tabpanel" id={tabId + '-panel-' + item.key} aria-labelledby={tabId + '-tab-' + item.key} hidden={tab !== item.key}>
          {tab === item.key && (item.key === 'members' ? members : canManage
            ? <WorkspacePartnerList key={workspaceId} workspace={workspace} companyId={companyId} />
            : <p role="status" className="rounded-md border border-outline-variant bg-surface-container-low p-6 text-sm text-on-surface-variant">Bạn cần quyền Quản lý thiết lập không gian và gói Phân phối để quản lý đối tác trong không gian.</p>)}
        </div>)}
      </> : members}
    </div>
    {editing && <WorkspaceForm key={workspace.id} companyId={companyId} companyName={companyName} workspace={workspace} onClose={() => setEditing(false)} onSaved={() => setEditing(false)} />}
  </div>;
}
