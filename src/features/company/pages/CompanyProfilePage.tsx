import { useState } from 'react';
import { Store } from 'lucide-react';
import { useAuthStore } from '@core/auth/auth.store';
import { Button } from '@shared/components/Button';
import { Badge } from '@shared/components/Badge';
import { LoadingSpinner } from '@shared/components/LoadingSpinner';
import { PageHeader } from '@shared/components/PageHeader';
import { useCompanyQuery } from '../api/company.queries';
import { CompanyProfileForm } from '../components/CompanyProfileForm';
import { CompanyQueryError } from '../components/CompanyQueryError';
import { CompanyStatus } from '../components/CompanyStatus';
import { MemberList } from '../components/MemberList';
import { JoinRequestList } from '../components/JoinRequestList';
import { LeaveCompanyButton } from '../components/LeaveCompanyButton';

export function CompanyProfilePage() {
  const actor = useAuthStore((state) => state.actor);
  const companyId = actor?.company?.companyId ?? '';
  const query = useCompanyQuery(companyId);
  const [editing, setEditing] = useState(false);
  if (query.isPending) return <LoadingSpinner label="Đang tải hồ sơ công ty..." />;
  if (query.isError) return <CompanyQueryError error={query.error} onRetry={() => void query.refetch()} />;
  const company = query.data;
  return <div>
    <PageHeader title="Quản lý công ty" description="Quản lý thông tin, thành viên và xét duyệt yêu cầu gia nhập." />
    <section aria-label="Thông tin công ty" className="mb-6 flex flex-wrap items-center gap-5 rounded-md border border-outline-variant bg-surface-container-low p-6 sm:p-7">
      <div className="grid size-14 shrink-0 place-items-center rounded-md bg-primary-container text-link"><Store size={28} aria-hidden="true" /></div>
      <div className="min-w-0 flex-1 basis-60"><h2 className="break-words text-2xl font-bold">{company.name}</h2><p className="mt-3 break-all text-sm text-on-surface-variant">MST: {company.taxCode || 'Chưa cập nhật'}</p><p className="mt-2 break-all text-xs text-on-surface-variant">Mã công ty: {company.id}</p></div>
      <div className="flex flex-wrap items-center gap-3"><CompanyStatus status={company.status} />{actor?.company?.owner && <Badge variant="warning">Chủ sở hữu</Badge>}</div>
      <div className="ml-auto flex max-w-full flex-wrap items-start gap-3">
        <Button variant="secondary" className="min-h-11 sm:min-w-40" onClick={() => setEditing(true)}>Chỉnh sửa</Button>
        <LeaveCompanyButton key={`${companyId}-leave`} companyId={companyId} companyName={company.name} />
      </div>
    </section>
    <div className="grid min-w-0 items-start gap-6 xl:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
      <MemberList key={`${companyId}-members`} companyId={companyId} ownerUserId={company.ownerUserId} />
      <JoinRequestList key={`${companyId}-requests`} companyId={companyId} />
    </div>
    {editing && <CompanyProfileForm key={`${companyId}-profile`} company={company} onClose={() => setEditing(false)} />}
  </div>;
}
