import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { getSessionVersion } from '@core/api/tokens';
import { useAuthStore } from '@core/auth/auth.store';
import { useUiStore } from '@core/ui/ui.store';
import { Badge } from '@shared/components/Badge';
import { Button } from '@shared/components/Button';
import { useWorkspaceAccessSync } from '../api/useWorkspaceAccessSync';
import { workspaceError } from '../api/workspace.errors';
import type { WorkspaceDiscoveryItem } from '../types';

export function WorkspaceRelationAction({ workspace, companyId, onJoin }: {
  workspace: WorkspaceDiscoveryItem; companyId: string; onJoin: () => void;
}) {
  const actor = useAuthStore((state) => state.actor);
  const syncAccess = useWorkspaceAccessSync(companyId);
  const navigate = useNavigate();
  const [opening, setOpening] = useState(false);
  if (workspace.relation_status === 'SUSPENDED') return <Badge variant="warning">Đang tạm đình chỉ</Badge>;
  if (workspace.relation_status === 'ACTIVE') return <Link to={`/workspaces/${workspace.id}/overview`} aria-busy={opening}
    className="inline-flex min-h-11 items-center text-xs font-bold text-link hover:underline sm:min-h-9"
    onClick={async (event) => {
      if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      if (!opening && actor?.workspaces.some((item) => item.id === workspace.id)) return;
      event.preventDefault();
      if (opening) return;
      setOpening(true);
      const version = getSessionVersion();
      try {
        if (!await syncAccess()) return;
        if (useAuthStore.getState().actor?.workspaces.some((item) => item.id === workspace.id)) navigate(`/workspaces/${workspace.id}/overview`);
        else useUiStore.getState().toastError('Chưa thể mở không gian. Vui lòng tải lại thông tin hoặc liên hệ quản trị viên.');
      } catch (error) {
        if (version === getSessionVersion() && useAuthStore.getState().actor?.company?.companyId === companyId) useUiStore.getState().toastError(workspaceError(error, 'Chưa thể tải quyền truy cập không gian. Vui lòng thử lại.'));
      } finally { setOpening(false); }
    }}>{opening ? 'Đang mở…' : 'Mở workspace'}</Link>;
  if (workspace.relation_status !== 'NONE' && workspace.relation_status !== 'PENDING') return null;
  const pending = workspace.relation_status === 'PENDING';
  return <Button disabled={pending} onClick={onJoin}
    aria-label={pending ? `Đã gửi yêu cầu: ${workspace.name}` : `Gửi yêu cầu tham gia ${workspace.name}`}
    className={`min-h-11 px-5 text-xs sm:min-h-9 sm:py-2 ${pending ? 'bg-surface-container-high! text-on-surface-variant! disabled:opacity-100!' : ''}`}>
    {pending ? 'Đã gửi yêu cầu' : 'Gửi yêu cầu tham gia'}
  </Button>;
}
