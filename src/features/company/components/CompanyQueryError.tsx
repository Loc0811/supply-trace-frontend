import { Button } from '@shared/components/Button';
import { useEffect } from 'react';
import { parseApiError } from '@core/api/problem';
import { useUiStore } from '@core/ui/ui.store';
import { companyError } from '../api/company.errors';

export function CompanyQueryError({ error, onRetry }: { error: unknown; onRetry: () => void }) {
  useEffect(() => { useUiStore.getState().toastError(companyError(error)); }, [error]);
  return parseApiError(error).status === 403
    ? <p role="status" className="text-sm text-on-surface-variant">Bạn không có quyền xem mục này.</p>
    : <Button variant="secondary" onClick={onRetry}>Thử lại</Button>;
}
