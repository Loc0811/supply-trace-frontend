import { useAuthStore } from '@core/auth/auth.store';
import { Badge } from '@shared/components/Badge';
import { IconButton } from '@shared/components/IconButton';
import { LoadingSpinner } from '@shared/components/LoadingSpinner';
import { Layers, Pencil } from 'lucide-react';
import { useId, useState } from 'react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import { useWorkspaceCompanyName, useWorkspaceList } from '../api/workspace.queries';
import { WorkspaceForm } from '../components/WorkspaceForm';
import { WorkspaceMemberList } from '../components/WorkspaceMemberList';
import { WorkspacePartnerList } from '../components/WorkspacePartnerList';
import { WorkspaceQueryError } from '../components/WorkspaceQueryError';

const tabs = [
  { key: 'members', label: 'Thành viên' },
  { key: 'partners', label: 'Đối tác' },
  { key: 'requests', label: 'Yêu cầu gia nhập' },
] as const;

type OverviewTab = (typeof tabs)[number]['key'];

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
  if (!workspace) {
    return (
      <div>
        <p role="status" className="mb-4 text-sm text-on-surface-variant">Không gian không còn trong danh sách công ty đang tham gia.</p>
        <Link to="/home/workspaces" className="text-sm font-bold text-link hover:underline">Quay lại danh sách không gian</Link>
      </div>
    );
  }

  const isOwner = workspace.ownerCompanyId === companyId;
  const canManage = isOwner && Boolean(actor?.bundles.includes('DISTRIBUTION')) && canManageSettings;
  const rawTab = params.get('tab');
  const tab: OverviewTab = rawTab === 'partners' ? 'partners' : rawTab === 'requests' ? 'requests' : 'members';
  const changeTab = (nextTab: OverviewTab) => {
    const next = new URLSearchParams(params);
    next.set('tab', nextTab);
    setParams(next, { replace: true });
  };

  const statusLabel = workspace.status === 'ACTIVE' ? 'Hoạt động'
    : workspace.status === 'CLOSING' ? 'Đang đóng'
      : workspace.status === 'ARCHIVED' ? 'Đã lưu trữ' : 'Chưa xác định';

  const members = canManageMembers
    ? <WorkspaceMemberList key={companyId + ':' + workspaceId} companyId={companyId} workspaceId={workspaceId} companyName={companyName} embedded={isOwner} />
    : <p role="status" className="p-5 text-sm text-on-surface-variant sm:p-6">Bạn cần quyền Gia nhập và quản lý nhân sự không gian để quản lý thành viên của công ty tại đây.</p>;

  const partnersPanel = (mode: 'partners' | 'requests') => canManage
    ? <WorkspacePartnerList key={`${workspaceId}:${mode}`} workspace={workspace} companyId={companyId} mode={mode} embedded />
    : <p role="status" className="p-5 text-sm text-on-surface-variant sm:p-6">Bạn cần quyền Quản lý thiết lập không gian và gói Phân phối để quản lý đối tác trong không gian.</p>;

  return (
    <div className="space-y-5">
      <section aria-labelledby="workspace-heading" className="rounded-md border border-outline-variant bg-surface-container-low p-5 sm:p-6">
        <div className="flex flex-wrap items-center gap-4">
          <div className="grid size-14 shrink-0 place-items-center rounded-md bg-primary-container text-link">
            <Layers size={26} aria-hidden="true" />
          </div>
          <div className="min-w-0 flex-1 basis-60">
            <h1 id="workspace-heading" className="break-words text-2xl font-bold">{workspace.name}</h1>
            <p className="mt-1 break-words text-sm text-on-surface-variant">
              Chủ quản: <span className="font-semibold text-on-surface">{workspace.ownerCompanyName}</span>
              <span aria-hidden="true"> • </span>
              {isOwner ? 'Công ty sở hữu' : 'Công ty đối tác'}
            </p>
            <p className="mt-1 break-all text-xs text-on-surface-variant">Mã không gian: {workspace.id}</p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Badge variant={workspace.status === 'ACTIVE' ? 'success' : 'neutral'}>{statusLabel}</Badge>
            {canManage && (
              <IconButton label="Chỉnh sửa thông tin không gian" variant="neutral" onClick={() => setEditing(true)}>
                <Pencil aria-hidden="true" />
              </IconButton>
            )}
          </div>
        </div>
        {workspace.description && (
          <p className="mt-4 border-t border-outline-variant pt-4 whitespace-pre-wrap break-words text-sm leading-6 text-on-surface-variant">
            {workspace.description}
          </p>
        )}
      </section>

      {isOwner ? (
        <section className="overflow-hidden rounded-md border border-outline-variant bg-surface-container-low">
          <nav role="tablist" aria-label="Thành viên, đối tác và yêu cầu gia nhập" className="flex flex-wrap gap-6 border-b border-outline-variant px-5 sm:px-6">
            {tabs.map((item, index) => (
              <button
                key={item.key}
                type="button"
                role="tab"
                id={tabId + '-tab-' + item.key}
                aria-selected={tab === item.key}
                aria-controls={tabId + '-panel-' + item.key}
                tabIndex={tab === item.key ? 0 : -1}
                onClick={() => changeTab(item.key)}
                onKeyDown={(event) => {
                  const next = event.key === 'ArrowRight' ? (index + 1) % tabs.length
                    : event.key === 'ArrowLeft' ? (index + tabs.length - 1) % tabs.length
                      : event.key === 'Home' ? 0
                        : event.key === 'End' ? tabs.length - 1 : null;
                  if (next === null) return;
                  event.preventDefault();
                  changeTab(tabs[next].key);
                  document.getElementById(tabId + '-tab-' + tabs[next].key)?.focus();
                }}
                className="flex min-h-12 items-center border-b-2 border-transparent px-1 text-[15px] font-bold text-on-surface-variant hover:text-link aria-selected:border-primary aria-selected:text-link"
              >
                {item.label}
              </button>
            ))}
          </nav>
          {tabs.map((item) => (
            <div key={item.key} role="tabpanel" id={tabId + '-panel-' + item.key} aria-labelledby={tabId + '-tab-' + item.key} hidden={tab !== item.key}>
              {tab === item.key && (item.key === 'members' ? members : partnersPanel(item.key))}
            </div>
          ))}
        </section>
      ) : members}

      {editing && (
        <WorkspaceForm
          key={workspace.id}
          companyId={companyId}
          companyName={companyName}
          workspace={workspace}
          onClose={() => setEditing(false)}
          onSaved={() => setEditing(false)}
        />
      )}
    </div>
  );
}
