import { Button } from '@shared/components/Button';
import { parseApiError } from '@core/api/problem';
import { companyError } from '../api/company.errors';

export function CompanyQueryError({ error, onRetry }: { error: unknown; onRetry: () => void }) {
  return <div role="alert" className="rounded-md border border-outline-variant bg-surface-container-low p-5 text-sm">
    <p className="text-error">{companyError(error)}</p>
    {parseApiError(error).status !== 403 && <Button variant="secondary" className="mt-3" onClick={onRetry}>Thử lại</Button>}
  </div>;
}
