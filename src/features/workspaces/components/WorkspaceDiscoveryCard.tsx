import type { WorkspaceDiscoveryItem } from '../types';
import { WorkspaceRelationAction } from './WorkspaceRelationAction';

export function WorkspaceDiscoveryCard({ workspace, companyId, onView, onJoin }: {
  workspace: WorkspaceDiscoveryItem;
  companyId: string;
  onView: () => void;
  onJoin: () => void;
}) {
  return <article className="flex min-h-[220px] min-w-0 flex-col rounded-md border border-outline-variant bg-surface-container-low p-5">
    <div className="flex flex-wrap items-start justify-between gap-3">
      <div className="min-w-0 flex-1 basis-48">
        <h3 className="break-words text-xl font-bold leading-6">{workspace.name}</h3>
        <p className="mt-2 break-words text-[13px] leading-4 text-on-surface-variant">Chủ quản: {workspace.owner_company_name}</p>
      </div>
      <span className="max-w-full shrink-0 rounded-sm bg-surface-container-high px-3 py-1.5 text-[11px] leading-4 text-on-surface-variant">{workspace.partner_count} đối tác</span>
    </div>
    <p className="mb-5 mt-5 whitespace-pre-wrap break-words text-[13px] leading-5">{workspace.description || 'Chưa có mô tả.'}</p>
    <div className="mt-auto flex flex-wrap items-center justify-between gap-3 border-t border-outline-variant pt-3.5">
      <button type="button" onClick={onView} aria-label={`Xem thông tin ${workspace.name}`} className="min-h-11 text-left text-[13px] font-bold text-link hover:underline sm:min-h-9">Xem thông tin</button>
      <WorkspaceRelationAction workspace={workspace} companyId={companyId} onJoin={onJoin} />
    </div>
  </article>;
}
