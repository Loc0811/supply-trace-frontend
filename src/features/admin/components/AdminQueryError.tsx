import { useEffect } from 'react';
import { parseApiError } from '@core/api/problem';
import { useUiStore } from '@core/ui/ui.store';
import { Button } from '@shared/components/Button';
import { adminError } from '../api/admin.errors';

export function AdminQueryError({ error, onRetry }: { error: unknown; onRetry: () => void }) {
  useEffect(() => { useUiStore.getState().toastError(adminError(error)); }, [error]);
  return parseApiError(error).status === 403 ? <p role="status" className="py-4 text-sm text-on-surface-variant">Bạn không có quyền xem mục này.</p>
    : <div className="flex flex-wrap items-center gap-3 py-4"><p className="text-sm text-on-surface-variant">Chưa tải được dữ liệu.</p><Button variant="secondary" onClick={onRetry}>Thử lại</Button></div>;
}
