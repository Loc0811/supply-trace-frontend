import { useState } from 'react';
import { ArrowRight, Building2, Layers, Truck, Users } from 'lucide-react';
import { Link } from 'react-router-dom';
import { useAuthStore } from '@core/auth/auth.store';
import { LoadingSpinner } from '@shared/components/LoadingSpinner';
import { PageHeader } from '@shared/components/PageHeader';
import { Pagination } from '@shared/components/Pagination';
import { useCompanyQuery, useCompanyWorkspaces } from '../api/company.queries';
import { CompanyQueryError } from '../components/CompanyQueryError';
import { CompanyStatus } from '../components/CompanyStatus';
import { BUSINESS_BUNDLES } from '../components/BundleSettings';

export function DashboardPage() {
  const actor = useAuthStore((state) => state.actor);
  const companyId = actor?.company?.companyId ?? '';
  const [page, setPage] = useState(0);
  const company = useCompanyQuery(companyId);
  const workspaces = useCompanyWorkspaces(companyId, page);
  const shortcuts = [
    { label: 'Thông tin và nhân sự', to: '/home/company', icon: Users },
    { label: 'Không gian làm việc', to: '/home/workspaces', icon: Building2 },
    ...(actor?.bundles.includes('SUPPLY') ? [{ label: 'Sản phẩm cung cấp', to: '/home/supplier/products', icon: Layers }] : []),
    ...(actor?.bundles.includes('TRANSPORT') ? [{ label: 'Phương tiện', to: '/home/transport/vehicles', icon: Truck }] : []),
    ...(actor?.bundles.length ? [{ label: 'Chuyến công ty', to: '/home/transport/trips', icon: Truck }] : []),
  ];
  return <div>
    <PageHeader title="Tổng quan công ty" description="Thông tin công ty, gói chức năng và các không gian làm việc đang tham gia." />
    <div className="mb-6 grid gap-4 md:grid-cols-3">
      <section className="min-w-0 rounded-md border border-outline-variant bg-surface-container-low p-5"><h2 className="text-sm text-on-surface-variant">Công ty hiện tại</h2>{company.isPending ? <LoadingSpinner /> : company.isError ? <CompanyQueryError error={company.error} onRetry={() => void company.refetch()} /> : <><p className="mb-3 mt-3 break-words text-xl font-bold">{company.data.name}</p><CompanyStatus status={company.data.status} /><p className="mt-3 break-all text-sm text-on-surface-variant">MST: {company.data.taxCode || 'Chưa cập nhật'}</p></>}</section>
      <section className="rounded-md border border-outline-variant bg-surface-container-low p-5"><h2 className="text-sm text-on-surface-variant">Gói chức năng đang bật</h2><p className="mt-3 text-3xl font-bold">{actor?.bundles.length ?? 0}<span className="ml-1 text-base font-normal text-on-surface-variant">/ 3</span></p><p className="mt-3 text-sm leading-6 text-on-surface-variant">{BUSINESS_BUNDLES.filter((bundle) => actor?.bundles.includes(bundle.code)).map((bundle) => bundle.label).join(' · ') || 'Chưa bật gói chức năng.'}</p><Link to="/home/company" className="mt-4 inline-block text-sm font-semibold text-link underline underline-offset-4">Quản lý gói chức năng</Link></section>
      <section className="rounded-md border border-outline-variant bg-surface-container-low p-5"><h2 className="text-sm text-on-surface-variant">Workspace đang tham gia</h2><p className="mt-3 text-3xl font-bold">{actor?.workspaces.length ?? 0}</p><p className="mt-3 text-sm leading-6 text-on-surface-variant">Các không gian làm việc công ty có quyền truy cập.</p><Link to="/home/workspaces" className="mt-4 inline-block text-sm font-semibold text-link underline underline-offset-4">Xem không gian làm việc</Link></section>
    </div>
    <section aria-labelledby="company-shortcuts-title" className="mb-6 rounded-md border border-outline-variant bg-surface-container-low p-5 sm:p-6">
      <h2 id="company-shortcuts-title" className="mb-4 text-lg font-bold">Truy cập nhanh</h2>
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">{shortcuts.map(({ label, to, icon: Icon }) => <Link key={to} to={to} className="flex min-h-14 items-center gap-3 rounded-md border border-outline-variant px-4 py-3 text-sm font-semibold hover:bg-surface"><Icon size={20} className="shrink-0 text-link" aria-hidden="true" /><span className="flex-1">{label}</span><ArrowRight size={18} className="shrink-0" aria-hidden="true" /></Link>)}</div>
    </section>
    <section aria-labelledby="dashboard-workspaces-title" className="rounded-md border border-outline-variant bg-surface-container-low p-5 sm:p-6">
      <h2 id="dashboard-workspaces-title" className="mb-5 text-lg font-bold">Không gian làm việc</h2>
      {workspaces.isPending ? <LoadingSpinner label="Đang tải workspace..." /> : workspaces.isError ? <CompanyQueryError error={workspaces.error} onRetry={() => void workspaces.refetch()} /> : <>
        {workspaces.data?.content.length ? <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">{workspaces.data.content.map((workspace) => {
          const accessible = actor?.workspaces.some((item) => item.id === workspace.id);
          return <article key={workspace.id} className="min-w-0 rounded-md border border-outline-variant p-5"><h3 className="break-words font-bold">{workspace.name}</h3><p className="mb-3 mt-2 text-xs text-on-surface-variant">{workspace.owner_company_id === companyId ? 'Công ty sở hữu' : 'Công ty đối tác'}</p><CompanyStatus status={workspace.status} />{workspace.description && <p className="mt-3 break-words text-sm leading-6 text-on-surface-variant">{workspace.description}</p>}{accessible ? <Link to={`/workspaces/${workspace.id}/overview`} className="mt-5 inline-flex min-h-11 items-center gap-2 text-sm font-bold text-link">Mở workspace<ArrowRight size={16} aria-hidden="true" /></Link> : <p className="mt-5 text-sm text-on-surface-variant">Hiện chưa có quyền truy cập workspace này.</p>}</article>;
        })}</div> : <p role="status" className="py-6 text-sm text-on-surface-variant">Công ty chưa có workspace trong trang này.</p>}
        <Pagination page={page} totalPages={workspaces.data?.totalPages ?? 0} onPageChange={setPage} />
      </>}
    </section>
  </div>;
}
