import { parseApiError } from '@core/api/problem';
import { useAuthStore } from '@core/auth/auth.store';
import { useUiStore } from '@core/ui/ui.store';
import { Button, Input, MediaThumbnail, Pagination, Select, Table, type TableColumn } from '@shared/components';
import { IconButton } from '@shared/components/IconButton';
import { useDebouncedValue } from '@shared/hooks/useDebouncedValue';
import { useServerPagination } from '@shared/hooks/useServerPagination';
import { formatQuantity } from '@shared/utils/format';
import { Pencil, Plus } from 'lucide-react';
import { useEffect, useState } from 'react';
import { useVehiclePage, vehicleError } from '../api/vehicles.api';
import { VehicleForm } from '../components/VehicleForm';
import { vehicleStatuses, type VehicleView } from '../types';

export function VehiclesPage() {
  const companyId = useAuthStore((s) => s.actor?.company?.companyId);
  return companyId ? <VehicleList key={companyId} companyId={companyId} /> : null;
}

function VehicleList({ companyId }: { companyId: string }) {
  const hasManagePerm = useAuthStore((s) => s.hasCompanyPermission('COMPANY:vehicle.manage'));
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState('');
  const [forbiddenManage, setForbiddenManage] = useState(false);
  const canManage = hasManagePerm && !forbiddenManage;
  const [dialog, setDialog] = useState<{ vehicle?: VehicleView; readOnly: boolean } | null>(null);
  const q = useDebouncedValue(search.trim());
  const [page, setPage] = useServerPagination({ q, status });
  const query = useVehiclePage(companyId, { q, status: status || undefined, page });
  const rows = query.data?.content ?? [], totalPages = query.data?.totalPages ?? 0, activePage = page;
  const forbidden = query.error && parseApiError(query.error).status === 403;
  useEffect(() => { if (query.error) useUiStore.getState().toastError(vehicleError(query.error)); }, [query.error]);
  const columns: TableColumn<VehicleView>[] = [
    { key: 'image', title: 'Ảnh', className: 'w-20', render: (v) => <MediaThumbnail src={v.imageUrl} alt={`Phương tiện ${v.plateNumber}`} fallbackIcon="vehicle" /> },
    { key: 'plate', title: 'Biển số', className: 'min-w-40', render: (v) => <strong className="wrap-anywhere">{v.plateNumber}</strong> },
    { key: 'capacity', title: 'Tải trọng tối đa', render: (v) => v.capacityKg == null ? 'Chưa cập nhật' : formatQuantity(v.capacityKg, 'kg') },
    { key: 'status', title: 'Trạng thái', render: (v) => <span className={'inline-block rounded px-3 py-1 text-xs whitespace-nowrap '
      + (v.status === 'ACTIVE' ? 'bg-emerald-50 text-emerald-800' : v.status === 'MAINTENANCE' ? 'bg-primary-container text-link' : 'bg-surface-container-high text-on-surface-variant')}>
      {vehicleStatuses[v.status]}</span> },
    { key: 'action', title: 'Thao tác', render: (v) => <div className="flex items-center gap-1 whitespace-nowrap text-sm font-semibold text-link">
      {!canManage ? '—' : <IconButton label={"Chỉnh sửa"} variant={'neutral'} type="button" onClick={() => setDialog({ vehicle: v, readOnly: false })}><Pencil aria-hidden="true" /></IconButton>}
    </div> },
  ];
  return <>
    <header className="mb-8 flex flex-wrap items-center justify-between gap-4">
      <div><h1 className="text-3xl font-bold">Phương tiện</h1>
        <p className="mt-3 text-[15px] text-on-surface-variant">Quản lý phương tiện của công ty.</p></div>
      {canManage && !forbidden && <Button className="min-h-11 sm:w-[244px]" disabled={!query.isSuccess}
        onClick={() => setDialog({ readOnly: false })}><Plus size={17} aria-hidden="true" />Thêm phương tiện</Button>}
    </header>
    <section className="flex flex-col overflow-hidden rounded-md border border-outline-variant bg-white lg:min-h-[min(699px,calc(100dvh-240px))]">
      <div className="grid items-end gap-5 p-4 sm:p-6 md:grid-cols-[minmax(0,1.65fr)_minmax(200px,1fr)]">
        <Input label="Tìm phương tiện" type="search" maxLength={100} placeholder="Nhập biển số xe" value={search}
          onChange={(e) => { setSearch(e.target.value); }} />
        <Select label="Trạng thái" placeholder="" value={status} options={[{ value: '', label: 'Tất cả trạng thái' },
          ...Object.entries(vehicleStatuses).map(([value, label]) => ({ value, label }))]}
          onChange={(e) => { setStatus(e.target.value); setPage(0); }} />
      </div>
      {forbidden ? <p className="p-6 text-sm text-on-surface-variant">Bạn không có quyền xem danh sách phương tiện.</p> :
        <Table caption="Danh sách phương tiện" columns={columns} dataSource={rows} rowKey={(v) => v.id}
          className="[&>div]:rounded-none [&>div]:border-x-0 [&_thead]:bg-surface-container [&_th]:text-[13px] [&_td]:h-[84px]"
          loading={query.isPending} error={query.isError ? 'Chưa tải được phương tiện.' : undefined} onRetry={() => void query.refetch()}
          emptyText={q || status ? 'Không tìm thấy phương tiện phù hợp.' : 'Công ty chưa có phương tiện.'} />}
      {query.isSuccess && <footer className="mt-auto flex flex-wrap items-center justify-between gap-3 p-4 sm:p-6">
        <p role="status" className="text-sm text-on-surface-variant">{rows.length
          ? 'Hiển thị ' + (activePage * 10 + 1) + '–' + (activePage * 10 + rows.length) + ' trong ' + (query.data?.totalElements ?? 0) + ' phương tiện' : '0 phương tiện'}</p>
        <Pagination page={activePage} totalPages={totalPages} onPageChange={setPage} />
      </footer>}
    </section>
    {!canManage && <p className="mt-4 text-sm text-on-surface-variant">Bạn có thể xem thông tin nhưng chưa có quyền chỉnh sửa phương tiện.</p>}
    {dialog && <VehicleForm companyId={companyId} vehicle={dialog.vehicle} readOnly={dialog.readOnly || !canManage}
      onClose={() => setDialog(null)} onForbidden={() => setForbiddenManage(true)} onSaved={() => {
        setDialog(null);
        if (!dialog.vehicle) { setSearch(''); setStatus(''); setPage(0); }
      }} />}
  </>;
}

