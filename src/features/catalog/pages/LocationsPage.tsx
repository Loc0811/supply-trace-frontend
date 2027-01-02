import { listQueryError } from '@shared/utils/listQuery';
import { useDebouncedValue } from '@shared/hooks/useDebouncedValue';
import { useServerPagination } from '@shared/hooks/useServerPagination';
import { useEffect, useState } from 'react';
import { MapPin, Plus, Search } from 'lucide-react';
import { parseApiError } from '@core/api/problem';
import { useAuthStore } from '@core/auth/auth.store';
import { useUiStore } from '@core/ui/ui.store';
import { Badge, Button, Input, LoadingSpinner, Pagination, Select } from '@shared/components';
import { useLocationPage } from '../api/locations.api';
import { LocationForm } from '../components/LocationForm';
import type { LocationView } from '../types';


export function LocationsPage() {
  const companyId = useAuthStore((state) => state.actor?.company?.companyId);
  return companyId ? <CompanyLocations key={companyId} companyId={companyId} /> : null;
}

function CompanyLocations({ companyId }: { companyId: string }) {
  const canManage = useAuthStore((state) => state.hasCompanyPermission('COMPANY:profile.manage'));
  const [search, setSearch] = useState(''), [status, setStatus] = useState('');
  const q = useDebouncedValue(search.trim());
  const [page, setPage] = useServerPagination({ q, status });
  const query = useLocationPage(companyId, { q, status: status || undefined, page });
  const [selectedId, setSelectedId] = useState('');
  const [creating, setCreating] = useState(false);
  const [saving, setSaving] = useState(false);
  const items = query.data?.content ?? [];
  const selected = items.find((item) => item.id === selectedId) ?? items[0];
  const forbidden = parseApiError(query.error).status === 403;

  useEffect(() => {
    if (query.error) useUiStore.getState().toastError(listQueryError(query.error) ?? (forbidden ? 'Bạn không có quyền xem địa điểm.' : 'Không tải được danh sách địa điểm.'));
  }, [query.error, forbidden]);

  const saved = (item: LocationView) => {
    setSelectedId(item.id);
    setSearch('');
    setCreating(false);
  };

  return <div>
    <header className="mb-8 flex flex-wrap items-center justify-between gap-5">
      <div>
        <h1 className="text-3xl font-bold">Địa điểm lấy và giao hàng</h1>
        <p className="mt-3 text-[15px] text-on-surface-variant">Quản lý địa chỉ kho theo công ty và không gian làm việc.</p>
      </div>
      {canManage && <Button className="min-h-11 sm:w-[236px]" disabled={saving || !query.isSuccess} onClick={() => setCreating(true)}>
        <Plus size={18} aria-hidden="true" />Thêm địa điểm
      </Button>}
    </header>
      <div className="grid items-start gap-5 md:grid-cols-[minmax(0,460fr)_minmax(0,634fr)]">
        <section className="min-w-0 rounded-md border border-outline-variant bg-surface-container-low p-4 sm:p-6 md:sticky md:top-0 md:min-h-[700px]">
          <h2 className="mb-8 text-lg font-bold">Địa điểm của công ty</h2>
          <div className="relative">
            <Input type="search" maxLength={100} label="Tìm địa chỉ" value={search} disabled={saving} placeholder="Tìm theo tên hoặc địa chỉ"
              className="pe-11" onChange={(event) => setSearch(event.target.value)} />
            <Search size={18} aria-hidden="true" className="pointer-events-none absolute right-4 bottom-4 text-on-surface-variant" />
          </div>
          <div className="mt-4"><Select label="Trạng thái" placeholder="" value={status} onChange={(event) => setStatus(event.target.value)} options={[{value: '', label: 'Tất cả trạng thái'}, {value: 'ACTIVE', label: 'Hoạt động'}, {value: 'INACTIVE', label: 'Ngừng hoạt động'}]} /></div>
          <div className="custom-scrollbar -mx-1 mt-6 max-h-64 space-y-3 overflow-auto md:max-h-[480px]">
            {query.isPending ? <LoadingSpinner label="Đang tải địa điểm..." /> : query.isError ? <div className="space-y-3 py-4"><p role="status" className="text-sm text-on-surface-variant">{forbidden ? 'Bạn không có quyền xem mục này.' : listQueryError(query.error) ?? 'Chưa tải được danh sách địa điểm.'}</p>{!forbidden && <Button variant="secondary" onClick={() => void query.refetch()}>Thử lại</Button>}</div> : items.map((item) => <button type="button" key={item.id} disabled={saving} aria-pressed={selected?.id === item.id} onClick={() => setSelectedId(item.id)}
              className="flex min-h-20 w-full items-center gap-4 rounded-md px-4 py-3 text-left hover:bg-surface focus-visible:-outline-offset-2 aria-pressed:bg-primary-container md:min-h-[98px]">
              <MapPin className="shrink-0 text-link" size={22} aria-hidden="true" />
              <span className="min-w-0 wrap-anywhere">
                <span className="flex flex-wrap items-center gap-2 font-bold">{item.name}
                  {item.status === 'INACTIVE' && <Badge size="sm">Ngừng hoạt động</Badge>}
                </span>
                <span className="mt-2 line-clamp-2 text-sm text-on-surface-variant">{item.address}</span>
              </span>
            </button>)}
            {!query.isPending && !query.isError && !items.length && <p role="status" className="p-2 text-sm text-on-surface-variant">
              {q || status ? 'Không tìm thấy địa điểm phù hợp.' : 'Công ty chưa có địa điểm.'}
            </p>}
          </div>
          <Pagination page={page} totalPages={query.data?.totalPages ?? 0} onPageChange={setPage} />
        </section>
        <section className="min-w-0 rounded-md border border-outline-variant bg-surface-container-low p-4 sm:p-6 md:min-h-[700px]">
          {selected ? <>
            <h2 className="mb-8 text-lg font-bold wrap-anywhere">{selected.name}</h2>
            <LocationForm key={selected.id} companyId={companyId} location={selected} readOnly={!canManage} onSaved={saved} onSaving={setSaving} />
          </> : <div className="flex min-h-48 flex-col items-center justify-center gap-4 text-center text-sm text-on-surface-variant md:min-h-[650px]">
            <MapPin size={32} className="text-link" aria-hidden="true" />
            <p>{q || status ? 'Thử tìm theo tên kho hoặc địa chỉ khác.' : 'Thêm địa điểm đầu tiên để quản lý kho lấy và giao hàng.'}</p>
          </div>}
        </section>
      </div>
    {canManage && creating && <LocationForm companyId={companyId} onSaved={saved} onClose={() => setCreating(false)} />}
  </div>;
}
