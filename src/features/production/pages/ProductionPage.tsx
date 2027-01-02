import { parseApiError } from '@core/api/problem';
import { useAuthStore } from '@core/auth/auth.store';
import { useUiStore } from '@core/ui/ui.store';
import { supplierProducts, useLocations, useProducts } from '@features/catalog';
import { useCompanyQuery } from '@features/company';
import { Button, Input, LoadingSpinner, Pagination, Select, Table, type TableColumn } from '@shared/components';
import { IconButton } from '@shared/components/IconButton';
import { useDebouncedValue } from '@shared/hooks/useDebouncedValue';
import { useServerPagination } from '@shared/hooks/useServerPagination';
import { listQueryError } from '@shared/utils/listQuery';
import { ArrowLeft, Eye, Plus, Search } from 'lucide-react';
import { useEffect, useState, type ReactNode } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { useProductionCycle, useProductionCyclePage } from '../api/production.api';
import { ActivityTypeList } from '../components/ActivityTypeList';
import { CycleForm } from '../components/CycleForm';
import { JournalList } from '../components/JournalList';
import { cycleStatuses, productionTypes, type CycleStatus, type CycleView } from '../types';

const pageSize = 5;
const dateLabel = (date: string | null) => date ? date.split('-').reverse().join('/') : '—';

function Status({ status }: { status: CycleStatus }) {
  const colors = {
    ACTIVE: 'bg-primary-container text-link',
    COMPLETED: 'bg-emerald-50 text-emerald-800',
    CANCELLED: 'bg-surface-container-high text-on-surface-variant',
  };
  return <span className={`inline-flex min-w-[123px] justify-center rounded-md px-3 py-1.5 text-xs font-bold whitespace-nowrap ${colors[status]}`}>
    {cycleStatuses[status]}
  </span>;
}

function InfoCard({ title, rows }: { title: string; rows: [string, string][] }) {
  return <section className="min-w-0 rounded-md border border-outline-variant bg-white p-5 sm:p-6">
    <h2 className="text-[19px] font-bold">{title}</h2>
    <dl className="mt-3 divide-y divide-outline-variant">
      {rows.map(([label, value]) => <div className="py-3.5 last:pb-0" key={label}>
        <dt className="text-[13px] text-on-surface-variant">{label}</dt>
        <dd className="mt-1 text-[17px] font-semibold wrap-anywhere">{value}</dd>
      </div>)}
    </dl>
  </section>;
}

export function ProductionPage({ view = 'cycles' }: { view?: 'cycles' | 'activity-types' }) {
  const companyId = useAuthStore((state) => state.actor?.company?.companyId);
  if (!companyId) return null;
  return view === 'activity-types'
    ? <ActivityTypeList key={companyId} companyId={companyId} />
    : <CompanyCycles key={companyId} companyId={companyId} />;
}

function CompanyCycles({ companyId }: { companyId: string }) {
  const canManageCycle = useAuthStore((state) => state.hasCompanyPermission('COMPANY:cycle.manage'));
  const companyName = useCompanyQuery(companyId).data?.name ?? 'Công ty của bạn';
  const products = useProducts(supplierProducts(companyId), null);
  const locations = useLocations(companyId);
  const [params, setParams] = useSearchParams();
  const selectedId = params.get('cycle');
  const journalTab = params.get('tab') === 'journals';
  const [form, setForm] = useState<'create' | CycleView | null>(null);
  const [search, setSearch] = useState('');
  const [productId, setProductId] = useState('');
  const [status, setStatus] = useState('');
  const q = useDebouncedValue(search.trim());
  const [page, setPage] = useServerPagination({ q, status, productId });
  const cycles = useProductionCyclePage(companyId, { q, status: status || undefined, supplierProductId: productId || undefined, page, size: pageSize }, !selectedId);
  const detail = useProductionCycle(companyId, selectedId ?? '');
  const selected = detail.data;
  const detailError = detail.error;
  const forbidden = cycles.isError && parseApiError(cycles.error).status === 403;
  const lookupError = products.error ?? locations.error;

  useEffect(() => { setForm(null); }, [selectedId]);
  useEffect(() => {
    if (cycles.error) useUiStore.getState().toastError(listQueryError(cycles.error) ?? (forbidden ? 'Bạn không có quyền xem chu kỳ sản xuất.' : 'Không tải được danh sách chu kỳ sản xuất.'));
  }, [cycles.error, forbidden]);
  useEffect(() => {
    if (lookupError) useUiStore.getState().toastError('Không tải được danh mục sản phẩm hoặc địa điểm.');
  }, [lookupError]);

  useEffect(() => {
    if (detailError) {
      const status = parseApiError(detailError).status;
      useUiStore.getState().toastError(status === 403 ? 'Bạn không có quyền xem chu kỳ này.' : status === 404 ? 'Không tìm thấy chu kỳ trong công ty này.' : 'Chưa tải được chi tiết chu kỳ sản xuất.');
    }
  }, [detailError]);

  const productList = products.data?.items ?? [];
  const locationList = locations.data ?? [];
  const productMap = new Map(productList.map((item) => [item.id, item]));
  const locationMap = new Map(locationList.map((item) => [item.id, item.name]));
  const locationName = (cycle: CycleView) => cycle.locationId ? locationMap.get(cycle.locationId) ?? 'Chưa tải được địa điểm' : 'Chưa chọn địa điểm';
  const productOptions = productList.map((item) => ({
    value: item.id, label: `${item.code} • ${item.name}`, disabled: item.status !== 'ACTIVE',
  }));
  const total = cycles.data?.totalElements ?? 0, totalPages = cycles.data?.totalPages ?? 0, currentPage = page;
  const start = currentPage * pageSize, rows = cycles.data?.content ?? [];
  const ready = (selectedId ? detail.isSuccess : cycles.isSuccess) && products.isSuccess && locations.isSuccess;
  const product = selected && productMap.get(selected.supplierProductId);
  const columns: TableColumn<CycleView>[] = [
    { key: 'name', title: 'Chu kỳ', className: 'min-w-44 wrap-anywhere', render: (item) => <>
      <strong>{item.name}</strong>
      <p className="mt-1 text-[13px] text-on-surface-variant">{locationName(item)}</p>
    </> },
    { key: 'product', title: 'Sản phẩm', className: 'min-w-32 wrap-anywhere',
      render: (item) => productMap.get(item.supplierProductId)?.name ?? '—' },
    { key: 'type', title: 'Loại', className: 'min-w-28', render: (item) => productionTypes[item.productionType] },
    { key: 'start', title: 'Bắt đầu', className: 'text-[13px] whitespace-nowrap', render: (item) => dateLabel(item.startedOn) },
    { key: 'expected', title: 'Dự kiến kết thúc', className: 'text-[13px] whitespace-nowrap', render: (item) => dateLabel(item.expectedEndOn) },
    { key: 'status', title: 'Trạng thái', className: 'w-40', render: (item) => <Status status={item.status} /> },
    { key: 'actions', title: 'Thao tác', className: "whitespace-nowrap", render: (item) =>
      <IconButton label={"Xem chi tiết"} variant={'neutral'} to={`?cycle=${item.id}`}><Eye aria-hidden="true" /></IconButton> },
  ];

  const tabClass = 'border-b-[3px] border-transparent py-3 font-semibold text-on-surface-variant aria-[current=page]:border-primary aria-[current=page]:font-bold aria-[current=page]:text-link';
  const renderHeader = (action: ReactNode) => selected && <>
      <header className="flex flex-wrap items-center justify-between gap-4">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-4">
            <h1 className="text-3xl font-bold wrap-anywhere">{selected.name}</h1>
            <Status status={selected.status} />
          </div>
          <p className="mt-3 text-[15px] wrap-anywhere text-on-surface-variant">{companyName} / Chi tiết chu kỳ sản xuất</p>
        </div>
        {selected.status === 'ACTIVE' && action}
      </header>
      <div className="mt-6 mb-6 flex flex-wrap items-center justify-between gap-3 border-b border-outline-variant">
        <nav aria-label="Chi tiết chu kỳ" className="flex flex-wrap gap-x-4 text-sm sm:gap-x-8 sm:text-base">
          <Link to={`?cycle=${selected.id}`} aria-current={!journalTab ? 'page' : undefined} className={tabClass}>Thông tin chu kỳ</Link>
          <Link to={`?cycle=${selected.id}&tab=journals`} aria-current={journalTab ? 'page' : undefined} className={tabClass}>Nhật ký sản xuất</Link>
        </nav>
        <Link to="." className="inline-flex min-h-11 items-center gap-2 text-sm font-semibold text-link hover:underline">
          <ArrowLeft size={16} aria-hidden="true" />Danh sách chu kỳ
        </Link>
      </div>
  </>;

  if (selectedId && detail.isPending) return <LoadingSpinner label="Đang tải chu kỳ..." />;
  if (selectedId && detail.isError) {
    const status = parseApiError(detail.error).status;
    return <div className="space-y-4">
      <Link to="." className="inline-flex min-h-11 items-center gap-2 text-sm font-semibold text-link hover:underline"><ArrowLeft size={16} aria-hidden="true" />Danh sách chu kỳ</Link>
      <p role="status" className="text-sm text-on-surface-variant">{status === 403 ? 'Bạn không có quyền xem chu kỳ này.' : status === 404 ? 'Không tìm thấy chu kỳ trong công ty này.' : 'Chưa tải được chi tiết chu kỳ.'}</p>
      {![403, 404].includes(status) && <Button variant="secondary" onClick={() => void detail.refetch()}>Tải lại chu kỳ</Button>}
    </div>;
  }
  if (selected && detail.isSuccess && journalTab) return <JournalList key={selected.id} companyId={companyId}
    cycle={selected} locationName={locationName(selected)} renderHeader={renderHeader} />;
  return <>
    {lookupError && <Button variant="secondary" className="mb-4" onClick={() => {
      if (products.isError) void products.refetch();
      if (locations.isError) void locations.refetch();
    }}>Tải lại danh mục</Button>}
    {selected && detail.isSuccess ? <>
      {renderHeader(canManageCycle ? <Button className="min-h-11 w-full sm:w-60" disabled={!ready}
        onClick={() => setForm(selected)}>Chỉnh sửa chu kỳ</Button> : null)}
      <div className="grid gap-6 md:grid-cols-2">
        <InfoCard title="Sản phẩm và vùng sản xuất" rows={[
          ['Sản phẩm cung cấp', product ? `${product.code} • ${product.name}` : '—'],
          ['Loại sản xuất', productionTypes[selected.productionType]], ['Địa điểm', locationName(selected)],
        ]} />
        <InfoCard title="Thời gian sản xuất" rows={[
          ['Ngày bắt đầu', dateLabel(selected.startedOn)], ['Dự kiến kết thúc', dateLabel(selected.expectedEndOn)],
          ['Kết thúc thực tế', selected.endedOn ? dateLabel(selected.endedOn) : selected.status === 'ACTIVE' ? 'Chưa kết thúc' : 'Chưa ghi nhận'],
        ]} />
      </div>
    </> : <>
      <header className="mb-8 flex flex-wrap items-center justify-between gap-4">
        <div className="min-w-0">
          <h1 className="text-3xl font-bold">Chu kỳ sản xuất</h1>
          <p className="mt-3 text-[15px] wrap-anywhere text-on-surface-variant">{companyName} / Quản lý các chu kỳ sản xuất của công ty.</p>
        </div>
        {canManageCycle && <Button className="min-h-11 w-full sm:w-[218px]" disabled={!ready} onClick={() => setForm('create')}>
          <Plus size={16} aria-hidden="true" />Tạo chu kỳ
        </Button>}
      </header>
      <section className="flex flex-col overflow-hidden rounded-md border border-outline-variant bg-white lg:min-h-[min(699px,calc(100dvh-240px))]">
        <div className="grid items-end gap-5 p-4 sm:p-6 md:grid-cols-[minmax(0,499fr)_minmax(0,288fr)_minmax(0,240fr)]">
          <div className="relative">
            <Input type="search" maxLength={100} label="Tìm chu kỳ" placeholder="Nhập tên chu kỳ hoặc sản phẩm" value={search} className="pl-11"
              onChange={(event) => { setSearch(event.target.value); }} />
            <Search size={17} aria-hidden="true" className="pointer-events-none absolute bottom-4 left-4 text-on-surface-variant" />
          </div>
          <Select label="Sản phẩm" placeholder="" value={productId} onChange={(event) => { setProductId(event.target.value); setPage(0); }}
            options={[{ value: '', label: 'Tất cả sản phẩm' }, ...productOptions.map(({ value, label }) => ({ value, label }))]} />
          <Select label="Trạng thái" placeholder="" value={status} onChange={(event) => { setStatus(event.target.value); setPage(0); }}
            options={[{ value: '', label: 'Tất cả trạng thái' }, ...Object.entries(cycleStatuses).map(([value, label]) => ({ value, label }))]} />
        </div>
        <Table caption="Danh sách chu kỳ sản xuất" columns={columns} rowKey={(item) => item.id} dataSource={rows}
          className="relative [&>div]:rounded-none [&>div]:border-x-0 [&>div]:border-t-0 [&_thead]:bg-surface-container [&_th]:text-[13px] [&_td]:h-[84px]"
          loading={cycles.isPending} error={cycles.isError ? forbidden ? 'Bạn không có quyền xem mục này.' : 'Chưa tải được danh sách chu kỳ.' : undefined}
          onRetry={forbidden ? undefined : () => void cycles.refetch()}
          emptyText={search || productId || status ? 'Không tìm thấy chu kỳ phù hợp.' : 'Chưa có chu kỳ sản xuất.'} />
        {cycles.isSuccess && <footer className="mt-auto flex flex-wrap items-center justify-between gap-4 p-4 sm:p-6 [&>div]:mt-0 [&>div]:flex-wrap">
          <p role="status" className="text-sm text-on-surface-variant">
            {total ? `Hiển thị ${start + 1}–${start + rows.length} trong ${total} chu kỳ` : '0 chu kỳ'}
          </p>
          <Pagination page={currentPage} totalPages={totalPages} onPageChange={setPage} />
        </footer>}
      </section>
    </>}
    {form && <CycleForm companyId={companyId} companyName={companyName} cycle={form === 'create' ? undefined : form}
      products={productOptions} locations={locationList.map((item) => ({
        value: item.id,
        label: `${item.name}${item.status === 'ACTIVE' ? '' : ' • Ngừng hoạt động'}`,
        disabled: item.status !== 'ACTIVE',
      }))}
      onClose={() => setForm(null)}
      onSaved={(saved) => { setForm(null); if (form === 'create') setParams({ cycle: saved.id }); }}
      onConflict={() => {
        setForm(null);
        if (selectedId) void detail.refetch();
        else void cycles.refetch();
        void products.refetch();
        void locations.refetch();
      }} />}
  </>;
}
