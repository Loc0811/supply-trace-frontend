import { useEffect, useState } from 'react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import { useAuthStore } from '@core/auth/auth.store';
import { parseApiError } from '@core/api/problem';
import { useUiStore } from '@core/ui/ui.store';
import { Button, Input, Pagination } from '@shared/components';
import { normalizeSearchText } from '@shared/utils/search';
import { batchError, useWorkspaceBatches } from '../api/batches.api';
import { TracePublicationPanel } from '../components/TracePublicationPanel';

export function WorkspaceTracePublicationsPage() {
  const { workspaceId } = useParams(), companyId = useAuthStore((s) => s.actor?.company?.companyId);
  return workspaceId && companyId ? <Publications key={companyId + ':' + workspaceId} companyId={companyId} workspaceId={workspaceId} /> : null;
}
function Publications({ companyId, workspaceId }: { companyId: string; workspaceId: string }) {
  const query = useWorkspaceBatches(companyId, workspaceId), [params, setParams] = useSearchParams();
  const [search, setSearch] = useState(''), [page, setPage] = useState(0), selected = params.get('batch');
  useEffect(() => { if (query.error) useUiStore.getState().toastError(batchError(query.error)); }, [query.error]);
  const term = normalizeSearchText(search), rows = (query.data ?? []).filter((b) => ['RECEIVED', 'REJECTED_ON_DELIVERY'].includes(b.status) && normalizeSearchText(b.code).includes(term));
  const pages = Math.ceil(rows.length / 8), activePage = Math.min(page, Math.max(0, pages - 1));
  const batch = selected ? query.data?.find((b) => b.id === selected) : rows[0];
  return <>
    <header className="mb-7"><h1 className="text-3xl font-bold">Công bố truy xuất</h1><p className="mt-3 text-sm text-on-surface-variant">Chỉ các lô đã chốt nhận hàng với số lượng dương mới được công bố.</p></header>
    <div className="grid min-w-0 items-start gap-5 lg:grid-cols-[minmax(0,0.65fr)_minmax(0,1.6fr)]">
      <section className="min-w-0 rounded-md border border-outline-variant bg-white p-5"><h2 className="mb-5 text-lg font-semibold">Lô đã nhận</h2>
        <Input label="Tìm mã lô" type="search" value={search} onChange={(e) => { setSearch(e.target.value); setPage(0); }} />
        {query.isPending ? <p role="status" className="py-5 text-sm text-on-surface-variant">Đang tải các lô đã nhận...</p> : query.isError ? <div className="space-y-3 py-5"><p className="text-sm text-on-surface-variant">{parseApiError(query.error).status === 403 ? 'Bạn không có quyền xem các lô này.' : 'Chưa tải được danh sách lô.'}</p>{parseApiError(query.error).status !== 403 && <Button variant="secondary" onClick={() => void query.refetch()}>Thử lại</Button>}</div>
          : !rows.length ? <p className="py-5 text-sm text-on-surface-variant">{search ? 'Không tìm thấy lô phù hợp.' : 'Chưa có lô đã chốt nhận hàng.'}</p> : <ul className="my-4 space-y-2">{rows.slice(activePage * 8, activePage * 8 + 8).map((b) => <li key={b.id}><button type="button" aria-pressed={batch?.id === b.id} onClick={() => { const next = new URLSearchParams(params); next.set('batch', b.id); setParams(next); }} className={'min-h-18 w-full rounded-md p-3 text-left hover:bg-surface ' + (batch?.id === b.id ? 'bg-primary-container' : '')}><span className="font-semibold wrap-anywhere">{b.code}</span><span className="mt-2 block text-xs text-on-surface-variant">{b.status === 'RECEIVED' ? 'Đã nhận hàng' : 'Từ chối nhận • Không thể công bố'}</span></button></li>)}</ul>}
        <Pagination page={activePage} totalPages={pages} onPageChange={setPage} />
        <Link to={`/workspaces/${workspaceId}/receiving`} className="mt-5 inline-block text-sm text-link underline">Mở sổ nhận hàng</Link>
      </section>
      {batch ? <TracePublicationPanel key={batch.id} companyId={companyId} workspaceId={workspaceId} batch={batch} /> : <p className="rounded-md border border-outline-variant bg-white p-6 text-sm text-on-surface-variant">{selected && query.isSuccess ? 'Không tìm thấy lô được chọn trong không gian này.' : 'Chọn một lô để quản lý công bố và mã QR.'}</p>}
    </div>
  </>;
}
