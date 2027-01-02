import { useDebouncedValue } from '@shared/hooks/useDebouncedValue';
import { useServerPagination } from '@shared/hooks/useServerPagination';
import { useState } from 'react';
import { useParams, useSearchParams } from 'react-router-dom';
import { useAuthStore } from '@core/auth/auth.store';
import { parseApiError } from '@core/api/problem';
import { Button, Input, Pagination, Select, Table, type TableColumn } from '@shared/components';
import { formatDateTime } from '@shared/utils/format';
import { useTrips, useTripError } from '../api/trips.api';
import { TripDetails } from '../components/TripDetails';
import { TripForm } from '../components/TripForm';
import { tripMethods, tripStatuses, type TripScope, type TripSummary } from '../types';

export function TripsPage() {
  const companyId = useAuthStore((s) => s.actor?.company?.companyId);
  const { workspaceId } = useParams();
  const [params, setParams] = useSearchParams();
  if (!companyId) return null;
  const scope: TripScope = workspaceId ? { companyId, kind: 'workspace', workspaceId } : { companyId, kind: 'ops' };
  const id = params.get('trip');
  const open = (id: string) => { const next = new URLSearchParams(params); if (id) next.set('trip', id); else next.delete('trip'); setParams(next); };
  return id ? <TripDetails key={companyId + ':' + (workspaceId ?? 'ops') + ':' + id} scope={scope} id={id} onBack={() => open('')} />
    : <TripList key={companyId + ':' + (workspaceId ?? 'ops')} scope={scope} onOpen={open} />;
}
function TripList({ scope, onOpen }: { scope: TripScope; onOpen: (id: string) => void }) {
  const canOrganize = useAuthStore((s) => s.hasAnyCompanyPermission(['COMPANY:supply_trip.manage', 'COMPANY:pickup_trip.manage']));
  const [creating, setCreating] = useState(false);
  const [search, setSearch] = useState(''), [status, setStatus] = useState(''), [method, setMethod] = useState('');
  const q = useDebouncedValue(search.trim());
  const [page, setPage] = useServerPagination({ q, status, method });
  const query = useTrips(scope, { q, status: status || undefined, selectionMethod: method || undefined, page });
  useTripError(query.error);
  const filtered = query.data?.content ?? [];
  const totalPages = query.data?.totalPages ?? 0, activePage = page;
  const columns: TableColumn<TripSummary>[] = [
    { key: 'code', title: 'Chuyến', render: (t) => <button className="min-h-11 text-left font-semibold wrap-anywhere text-link hover:underline" onClick={() => onOpen(t.id)}>{t.code}</button> },
    { key: 'method', title: 'Hình thức', render: (t) => t.selectionMethod ? tripMethods[t.selectionMethod] : 'Chưa chọn' },
    { key: 'status', title: 'Trạng thái', render: (t) => <span className="rounded bg-primary-container px-2 py-1 text-xs text-link">{tripStatuses[t.status] ?? t.status}</span> },
    { key: 'created', title: 'Tạo lúc', render: (t) => formatDateTime(t.createdAt) },
    { key: 'started', title: 'Khởi hành', render: (t) => formatDateTime(t.startedAt) },
  ];
  return <>
    <header className="mb-8 flex flex-wrap items-center justify-between gap-4"><div><h1 className="text-3xl font-bold">{scope.kind === 'ops' ? 'Chuyến công ty' : 'Chuyến giao hàng'}</h1>
      <p className="mt-3 text-[15px] text-on-surface-variant">{scope.kind === 'ops' ? 'Theo dõi chuyến theo vai trò vận hành của bạn.' : 'Chỉ hiển thị dữ liệu chuyến trong phạm vi không gian này.'}</p></div>
      {scope.kind === 'ops' && canOrganize && <Button disabled={!query.isSuccess} onClick={() => setCreating(true)}>Tạo chuyến</Button>}</header>
    <section className="overflow-hidden rounded-md border border-outline-variant bg-white">
      <div className="grid items-end gap-4 p-5 md:grid-cols-[2fr_1fr_1fr]">
        <Input label="Tìm chuyến" type="search" maxLength={100} placeholder="Mã chuyến" value={search} onChange={(e) => { setSearch(e.target.value); }} />
        <Select label="Trạng thái" placeholder="" value={status} options={[{ value: '', label: 'Tất cả trạng thái' }, ...Object.entries(tripStatuses).map(([value, label]) => ({ value, label }))]}
          onChange={(e) => { setStatus(e.target.value); setPage(0); }} />
        <Select label="Hình thức" placeholder="" value={method} options={[{ value: '', label: 'Tất cả hình thức' }, ...Object.entries(tripMethods).map(([value, label]) => ({ value, label }))]}
          onChange={(e) => { setMethod(e.target.value); setPage(0); }} />
      </div>
      {query.error && parseApiError(query.error).status === 403 ? <p className="p-5 text-sm text-on-surface-variant">Bạn không có quyền xem danh sách chuyến.</p> :
        <Table caption="Danh sách chuyến" columns={columns} dataSource={filtered} rowKey={(t) => t.id}
          loading={query.isPending} error={query.isError ? 'Chưa tải được danh sách chuyến.' : undefined} onRetry={() => void query.refetch()} emptyText="Chưa có chuyến phù hợp." />}
      <footer className="flex flex-wrap items-center justify-between gap-4 p-5"><p className="text-sm text-on-surface-variant">{query.data?.totalElements ?? 0} chuyến</p>
        <Pagination page={activePage} totalPages={totalPages} onPageChange={setPage} /></footer>
    </section>
    {creating && <TripForm scope={scope} onClose={() => setCreating(false)} onCreated={(trip) => { setCreating(false); onOpen(trip.id); }} />}
  </>;
}

