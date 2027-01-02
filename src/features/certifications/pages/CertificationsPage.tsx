import { parseApiError } from '@core/api/problem';
import { useAuthStore } from '@core/auth/auth.store';
import { useUiStore } from '@core/ui/ui.store';
import { useCompanyQuery } from '@features/company';
import { Button, Input, Pagination, Select, Table, type TableColumn } from '@shared/components';
import { IconButton } from '@shared/components/IconButton';
import { useDebouncedValue } from '@shared/hooks/useDebouncedValue';
import { useServerPagination } from '@shared/hooks/useServerPagination';
import { listQueryError } from '@shared/utils/listQuery';
import { ArrowDown, ArrowUp, Eye, Plus, Search } from 'lucide-react';
import { useEffect, useState } from 'react';
import { useCertificatePage, useCertificateSnapshot, useCertificates } from '../api/certificates.api';
import { forgetExtraction, savedExtraction } from '../api/extraction.api';
import { CertificateForm, PdfUploadDialog } from '../components/CertificateForm';
import { CertificateReviewPanel, CertificateStatus } from '../components/CertificateReviewPanel';
import { certificateScopeLabels, certificateStatuses, type CertificatePdf, type CertificateView } from '../types';

const pageSize = 5;
const dateLabel = (date: string | null) => date ? date.split('-').reverse().join('/') : '—';
const statusOf = (item: CertificateView) => item.status === 'REVOKED' ? 'REVOKED' : item.latestRevision.reviewStatus;

type View =
  | { step: 'details'; certificate: CertificateView }
  | { step: 'upload'; certificate?: CertificateView }
  | { step: 'form'; certificate?: CertificateView; pdf: CertificatePdf };

export function CertificationsPage() {
  const companyId = useAuthStore((state) => state.actor?.company?.companyId);
  return companyId ? <CompanyCertificates key={companyId} companyId={companyId} /> : null;
}

function CompanyCertificates({ companyId }: { companyId: string }) {
  const canSubmit = useAuthStore((state) => state.hasCompanyPermission('COMPANY:certificate.submit'));
  const companyName = useCompanyQuery(companyId).data?.name ?? 'Công ty của bạn';
  const [view, setView] = useState<View | null>(null);
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState('');
  const [scope, setScope] = useState('');
  const [newest, setNewest] = useState(true);
  const q = useDebouncedValue(search.trim());
  const [page, setPage] = useServerPagination({ q, status, scope, newest });
  const query = useCertificatePage(companyId, { q, status: status || undefined, scope: scope || undefined, sortDir: newest ? 'desc' : 'asc', page, size: pageSize });
  const snapshot = useCertificateSnapshot(companyId, view?.step === 'details' || view?.step === 'upload' ? view.certificate : undefined);
  const forbidden = query.isError && parseApiError(query.error).status === 403;
  const [recovery, setRecovery] = useState(() => savedExtraction(companyId));
  const resumeQuery = useCertificates(companyId, Boolean(recovery?.certificateId));
  const close = () => {
    setRecovery(savedExtraction(companyId));
    setView(null);
  };

  useEffect(() => {
    if (query.error) useUiStore.getState().toastError(listQueryError(query.error) ?? (forbidden ? 'Bạn không có quyền xem chứng nhận.' : 'Không tải được danh sách chứng nhận.'));
  }, [query.error, forbidden]);

  useEffect(() => {
    if (view?.step === 'form' || view?.step === 'details') document.getElementById('main-content')?.scrollTo({ top: 0 });
  }, [view?.step]);

  if (view?.step === 'form') return <CertificateForm companyId={companyId} certificate={view.certificate}
    initialPdf={view.pdf} onClose={close} onSaved={() => {
      close();
      setSearch('');
      setStatus('');
      setScope('');
      if (!view.certificate) { setNewest(true); setPage(0); }
    }} />;

  const items = query.data?.content ?? [];
  const selected = view?.step === 'details' ? snapshot.data ?? view.certificate
    : view?.step === 'upload' ? view.certificate : undefined;
  if (selected) return <>
    <CertificateReviewPanel key={selected.latestRevision.id} companyId={companyId} item={selected} onClose={close}
      onRevise={() => setView({ step: 'upload', certificate: selected })} />
    {view?.step === 'upload' && <PdfUploadDialog companyId={companyId} title="Tạo phiên bản mới" certificateId={selected.id}
      onClose={() => setView({ step: 'details', certificate: selected })}
      onContinue={(pdf) => setView({ step: 'form', pdf, certificate: selected })} />}
  </>;

  const original = items.find((item) => item.id === recovery?.certificateId) ?? resumeQuery.data?.find((item) => item.id === recovery?.certificateId);
  const canResume = !recovery?.certificateId || (original?.status === 'ACTIVE' &&
    ['APPROVED', 'REJECTED'].includes(original.latestRevision.reviewStatus));
  const totalPages = query.data?.totalPages ?? 0, currentPage = page;
  const total = query.data?.totalElements ?? 0, start = currentPage * pageSize;
  const rows = items;
  const columns: TableColumn<CertificateView>[] = [
    { key: 'name', title: 'Chứng chỉ', className: 'w-[29%] min-w-48 wrap-anywhere', render: ({ latestRevision: revision }) => <>
      <strong className="text-[15px]">{revision.name}{revision.number && ` • ${revision.number}`}</strong>
      <p className="mt-1 line-clamp-2 text-[13px] text-on-surface-variant">{revision.scopeDescription}</p>
    </> },
    { key: 'issuer', title: 'Đơn vị cấp', className: 'w-1/4 min-w-40 wrap-anywhere', render: (item) => item.latestRevision.issuer },
    { key: 'scope', title: 'Phạm vi', render: (item) => <span className="inline-block rounded-md bg-primary-container px-2 py-1 text-xs font-semibold whitespace-nowrap">{certificateScopeLabels[item.scope] ?? 'Chưa xác định'}</span> },
    { key: 'expiry', title: 'Hiệu lực đến', className: 'whitespace-nowrap', render: (item) => dateLabel(item.latestRevision.validUntil) },
    { key: 'status', title: 'Trạng thái', render: (item) => <CertificateStatus item={item} /> },
    { key: 'actions', title: 'Thao tác', render: (item) =>
      <IconButton label={statusOf(item) === 'SUBMITTED' ? 'Xét duyệt' : statusOf(item) === 'DRAFT' ? 'Xem bản nháp' : 'Xem chi tiết'} variant={'neutral'} type="button" onClick={() => setView({ step: 'details', certificate: item })}><Eye aria-hidden="true" /></IconButton> },
  ];

  return <>
    <header className="mb-8 flex flex-wrap items-center justify-between gap-4">
      <div className="min-w-0">
        <h1 className="text-3xl font-bold">Chứng nhận</h1>
        <p className="mt-3 text-[15px] wrap-anywhere text-on-surface-variant">{companyName} / Quản lý hồ sơ chứng nhận và các phiên bản.</p>
      </div>
      {canSubmit && <Button className="min-h-11 w-full sm:w-[232px]" disabled={forbidden} onClick={() => setView({ step: 'upload' })}>
        <Plus size={16} aria-hidden="true" />Thêm chứng chỉ
      </Button>}
    </header>
    {canSubmit && recovery && query.isSuccess && <aside className="mb-5 flex flex-wrap items-center gap-3 rounded-md border border-outline-variant bg-white p-4 text-sm">
      <p className="min-w-40 flex-1 wrap-anywhere">{canResume
        ? `Bạn có tác vụ đọc PDF chưa lưu${original ? ' cho ' + original.latestRevision.name : ''}.`
        : 'Không thể tiếp tục tạo phiên bản cho chứng nhận này.'}</p>
      <Button variant="secondary" onClick={() => {
        forgetExtraction(companyId, recovery.jobId);
        setRecovery(undefined);
      }}>Bỏ theo dõi</Button>
      {canResume && <Button onClick={() => setView({ step: 'form', certificate: original,
        pdf: { file: null, fileId: recovery.fileId, jobId: recovery.jobId } })}>Tiếp tục đối chiếu</Button>}
    </aside>}
    <section className="flex flex-col overflow-hidden rounded-md border border-outline-variant bg-white lg:min-h-[min(699px,calc(100dvh-240px))]">
      <div className="grid items-end gap-5 p-4 sm:p-6 md:grid-cols-2 xl:grid-cols-[minmax(0,2fr)_minmax(0,1fr)_minmax(0,1fr)_auto]">
        <div className="relative">
          <Input type="search" maxLength={100} label="Tìm chứng chỉ" placeholder="Tên chứng chỉ, số hiệu hoặc đơn vị cấp" value={search} className="pl-11"
            onChange={(event) => { setSearch(event.target.value); }} />
          <Search size={17} aria-hidden="true" className="pointer-events-none absolute bottom-4 left-4 text-on-surface-variant" />
        </div>
        <Select label="Phạm vi" placeholder="" value={scope} onChange={(event) => { setScope(event.target.value); setPage(0); }}
          options={[{ value: '', label: 'Tất cả phạm vi' }, ...Object.entries(certificateScopeLabels).map(([value, label]) => ({ value, label }))]} />
        <Select label="Trạng thái" placeholder="" value={status} onChange={(event) => { setStatus(event.target.value); setPage(0); }}
          options={[{ value: '', label: 'Tất cả trạng thái' }, ...Object.entries(certificateStatuses).map(([value, label]) =>
            ({ value, label }))]} />
        <Button variant="secondary" className="min-h-[49px] rounded-md! border border-outline-variant bg-white! enabled:hover:bg-surface!"
          onClick={() => { setNewest(!newest); setPage(0); }}>
          {newest ? <>Mới nhất trước <ArrowDown size={16} aria-hidden="true" /></> : <>Cũ nhất trước <ArrowUp size={16} aria-hidden="true" /></>}
        </Button>
      </div>
      <Table caption="Danh sách chứng nhận" columns={columns} rowKey={(item) => item.id} dataSource={rows}
        className="[&>div]:rounded-none [&>div]:border-x-0 [&>div]:border-t-0 [&_thead]:bg-surface-container [&_th]:text-[13px] [&_td]:h-[82px] [&_td]:text-[13px]"
        loading={query.isPending} error={query.isError ? forbidden ? 'Bạn không có quyền xem mục này.' : 'Chưa tải được danh sách chứng nhận.' : undefined}
        onRetry={forbidden ? undefined : () => void query.refetch()}
        emptyText={q || status || scope ? 'Không tìm thấy chứng chỉ phù hợp.' : 'Chưa có chứng chỉ.'} />
      {query.isSuccess && <footer className="mt-auto flex flex-wrap items-center justify-between gap-4 p-4 sm:p-6 [&>div]:mt-0 [&>div]:flex-wrap">
        <p role="status" className="text-sm text-on-surface-variant">
          {total ? `Hiển thị ${start + 1}–${start + rows.length} trong ${total} chứng chỉ` : '0 chứng chỉ'}
        </p>
        <Pagination page={currentPage} totalPages={totalPages} onPageChange={setPage} />
      </footer>}
    </section>
    {view?.step === 'upload' && <PdfUploadDialog companyId={companyId} title="Thêm chứng chỉ"
      onClose={close} onContinue={(pdf) => setView({ step: 'form', pdf })} />}
  </>;
}
