import { useEffect } from 'react';
import { parseApiError } from '@core/api/problem';
import { useUiStore } from '@core/ui/ui.store';
import { Button } from '@shared/components/Button';
import { workspaceError } from '../api/workspace.errors';

export function WorkspaceQueryError({ error, onRetry }: { error: unknown; onRetry: () => void }) {
  useEffect(() => { useUiStore.getState().toastError(workspaceError(error)); }, [error]);
  const forbidden = parseApiError(error).status === 403;
  return <div className="flex flex-wrap items-center gap-3">
    <p role="status" className="text-sm text-on-surface-variant">{forbidden ? 'Bạn không có quyền xem mục này.' : 'Chưa tải được dữ liệu không gian.'}</p>
    {!forbidden && <Button variant="secondary" onClick={onRetry}>Thử lại</Button>}
  </div>;
}
