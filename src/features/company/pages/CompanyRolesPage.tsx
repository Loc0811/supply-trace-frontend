import { useState } from 'react';
import { LockKeyhole, Plus } from 'lucide-react';
import { useAuthStore } from '@core/auth/auth.store';
import { Badge } from '@shared/components/Badge';
import { Button } from '@shared/components/Button';
import { LoadingSpinner } from '@shared/components/LoadingSpinner';
import { PageHeader } from '@shared/components/PageHeader';
import { useCompanyQuery } from '../api/company.queries';
import { useCompanyRoles } from '../api/roles.api';
import { CompanyQueryError } from '../components/CompanyQueryError';
import { CompanyRoleEditor } from '../components/CompanyRoleEditor';

export function CompanyRolesPage() {
  const companyId = useAuthStore((state) => state.actor?.company?.companyId) ?? '';
  const company = useCompanyQuery(companyId);
  const roles = useCompanyRoles(companyId);
  const [selection, setSelection] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const selectedRole = selection === 'new' ? null : roles.data?.find((role) => role.id === selection) ?? roles.data?.[0] ?? null;
  if (company.isPending) return <LoadingSpinner label="Đang tải thông tin công ty..." />;
  if (company.isError) return <CompanyQueryError error={company.error} onRetry={() => void company.refetch()} />;
  return <div>
    <PageHeader title="Vai trò công ty" description={`${company.data.name} / Thiết lập vai trò và các quyền được cấp cho nhân viên.`} />
    {roles.isPending ? <LoadingSpinner label="Đang tải vai trò công ty..." /> : roles.isError ? <CompanyQueryError error={roles.error} onRetry={() => void roles.refetch()} /> : <div className="mb-8 grid min-w-0 items-start gap-6 xl:grid-cols-[300px_minmax(0,1fr)]">
      <section aria-labelledby="company-roles-title" className="min-w-0 rounded-md border border-outline-variant bg-surface-container-low p-5 sm:p-6">
        <h2 id="company-roles-title" className="mb-5 text-xl font-bold">Vai trò</h2>
        <Button className="mb-5 min-h-11 w-full" disabled={saving} onClick={() => setSelection('new')}><Plus size={18} aria-hidden="true" />Tạo vai trò mới</Button>
        {roles.data.length ? <ul className="space-y-2">{roles.data.map((role) => <li key={role.id}>
          <button type="button" disabled={saving} aria-pressed={selectedRole?.id === role.id} onClick={() => setSelection(role.id)} className={`flex min-h-12 w-full items-start gap-3 rounded-md px-3 py-3 text-left text-sm hover:bg-primary-container/60 disabled:cursor-wait ${selectedRole?.id === role.id ? 'bg-primary-container text-link' : ''}`}>
            {role.systemDefault && <LockKeyhole size={16} aria-hidden="true" className="mt-0.5 shrink-0" />}<span className="min-w-0 break-words font-semibold">{role.name}{role.status === 'INACTIVE' && <span className="mt-2 block"><Badge>Ngừng hoạt động</Badge></span>}</span>
          </button>
        </li>)}</ul> : <p role="status" className="text-sm text-on-surface-variant">Chưa có vai trò công ty. Tạo vai trò đầu tiên để cấu hình quyền.</p>}
      </section>
      <CompanyRoleEditor key={`${companyId}-${selectedRole?.id ?? 'new'}`} companyId={companyId} role={selectedRole} onSaved={setSelection} onCancel={() => setSelection(null)} onSavingChange={setSaving} />
    </div>}
  </div>;
}
