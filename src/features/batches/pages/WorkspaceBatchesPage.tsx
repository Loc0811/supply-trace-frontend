import { parseApiError } from '@core/api/problem';
import { useAuthStore } from '@core/auth/auth.store';
import { useUiStore } from '@core/ui/ui.store';
import { useUnits } from '@features/catalog';
import { useSupplyCandidates } from '@features/procurement';
import { Button, Input, LoadingSpinner, Pagination, Select, Table, type TableColumn } from '@shared/components';
import { IconButton } from '@shared/components/IconButton';
import { useDebouncedValue } from '@shared/hooks/useDebouncedValue';
import { formatDateTime, formatQuantity } from '@shared/utils/format';
import { readPage } from '@shared/utils/listQuery';
import { Eye, Search } from 'lucide-react';
import { useEffect, useId, useRef, useState } from 'react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import { batchError, useBatchOrder, useWorkspaceBatch, useWorkspaceBatches } from '../api/batches.api';
import { BatchStatus } from '../components/BatchStatus';
import { batchStatuses, type BatchView } from '../types';

export function WorkspaceBatchesPage() {
  const { workspaceId } = useParams();
  const companyId = useAuthStore((s) => s.actor?.company?.companyId);
  return companyId && workspaceId ? <WorkspaceBatchList key={companyId + ':' + workspaceId} companyId={companyId} workspaceId={workspaceId} /> : null;
}

function WorkspaceBatchList({ companyId, workspaceId }: { companyId: string; workspaceId: string }) {
  const mappings = useSupplyCandidates({ companyId, workspaceId }, true);
  const units = useUnits();
  const [params, setParams] = useSearchParams();
  const q = params.get('q') ?? '', status = params.get('status') ?? '', batchId = params.get('batch');
  const page = readPage(params.get('page'));
  const query = useWorkspaceBatches(companyId, workspaceId, { q, status: status || undefined, page });
  const [draft, setDraft] = useState(q);
  const debounced = useDebouncedValue(draft.trim(), 350);
  const observedQuery = useRef(q);
  useEffect(() => {
    if (observedQuery.current !== q) { observedQuery.current = q; setDraft(q); return; }
    if (debounced !== draft.trim() || debounced === q) return;
    const next = new URLSearchParams(params);
    if (debounced) next.set('q', debounced); else next.delete('q');
    next.delete('page');
    observedQuery.current = debounced;
    setParams(next, { replace: true });
  }, [debounced, draft, q, params, setParams]);
  const error = query.error || mappings.error || units.error;
  useEffect(() => { if (error) useUiStore.getState().toastError(batchError(error)); }, [error]);
  const product = (b: BatchView) => mappings.data?.find((m) => m.supplierCompanyId === b.supplierCompanyId && m.supplierProductId === b.supplierProductId);
  const unit = (id: string) => units.data?.find((u) => u.id === id)?.code;
  const rows = query.data?.content ?? [];
  const totalPages = query.data?.totalPages ?? 0;
  function update(key: string, value: string, replace = true) {
    const next = new URLSearchParams(params);
    if (key !== 'batch' && key !== 'page') next.delete('page');
    if (value) next.set(key, value); else next.delete(key);
    setParams(next, { replace });
  }
  const columns: TableColumn<BatchView>[] = [
    { key: 'batch', title: 'Lô / Sản phẩm', render: (b) => <div className="max-w-80 wrap-anywhere">
      <button type="button" className="text-left font-semibold text-link hover:underline" onClick={() => update('batch', b.id, false)}>{b.code}</button>
      <p className="mt-1 text-sm text-on-surface-variant">{product(b)?.supplierProductName ?? b.supplierProductId}</p></div> },
    { key: 'supplier', title: 'Nhà cung cấp', render: (b) => <span className="wrap-anywhere">{product(b)?.supplierCompanyName ?? b.supplierCompanyId}</span> },
    { key: 'quantity', title: 'Số lượng chuẩn bị', render: (b) => formatQuantity(b.preparedQuantity, unit(b.unitId)) },
    { key: 'status', title: 'Trạng thái', render: (b) => <BatchStatus status={b.status} /> },
    { key: 'action', title: 'Thao tác', render: (b) => <IconButton label={"Xem chi tiết"} variant={'neutral'} onClick={() => update('batch', b.id, false)}><Eye aria-hidden="true" /></IconButton> },
  ];
  return <>
    <header className="mb-8"><h1 className="text-3xl font-bold">Lô hàng không gian</h1>
      <p className="mt-3 text-[15px] text-on-surface-variant">Theo dõi lô của các nhà cung cấp trong không gian làm việc.</p></header>
    <section className="overflow-hidden rounded-md border border-outline-variant bg-white">
      <div className="grid items-end gap-4 p-4 sm:p-6 md:grid-cols-2">
        <div className="relative min-w-0"><Input label="Tìm lô" type="search" maxLength={100} value={draft} placeholder="Tìm mã lô, sản phẩm, nhà cung cấp" onChange={(e) => setDraft(e.target.value)} className="ps-11" /><Search size={18} aria-hidden="true" className="pointer-events-none absolute bottom-4 left-3.5 text-on-surface-variant" /></div>
        <Select label="Trạng thái" placeholder="" value={status} onChange={(e) => update('status', e.target.value)}
          options={[{ value: '', label: 'Tất cả trạng thái' }, ...Object.entries(batchStatuses).map(([value, label]) => ({ value, label }))]} />
      </div>
      {query.error && parseApiError(query.error).status === 403 ? <p className="p-5 text-sm text-on-surface-variant">Bạn không có quyền xem lô của không gian này.</p> :
        <Table caption="Danh sách lô của không gian" columns={columns} dataSource={rows} rowKey={(b) => b.id}
          loading={query.isPending} error={query.isError ? 'Chưa tải được danh sách lô.' : undefined} onRetry={() => void query.refetch()} emptyText="Chưa có lô phù hợp." />}
      <div className="p-5"><Pagination page={page} totalPages={totalPages} onPageChange={(p) => update('page', String(p))} /></div>
    </section>
    {(mappings.isError || units.isError) && <Button variant="secondary" className="mt-4" onClick={() => { void mappings.refetch(); void units.refetch(); }}>Tải lại thông tin sản phẩm</Button>}
    {batchId && <WorkspaceBatchDialog key={batchId} companyId={companyId} workspaceId={workspaceId} batchId={batchId}
      unit={unit} onClose={() => update('batch', '')} />}
  </>;
}

function WorkspaceBatchDialog({ companyId, workspaceId, batchId, unit, onClose }: {
  companyId: string; workspaceId: string; batchId: string; unit: (id: string) => string | undefined; onClose: () => void;
}) {
  const query = useWorkspaceBatch(companyId, workspaceId, batchId);
  const order = useBatchOrder(companyId, query.data?.orderId ?? '', [workspaceId]);
  const ref = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  useEffect(() => {
    const previous = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    const dialog = ref.current;
    if (dialog && !dialog.open) dialog.showModal();
    return () => { if (dialog?.open) dialog.close(); if (previous?.isConnected) previous.focus(); };
  }, []);
  useEffect(() => { if (query.error) useUiStore.getState().toastError(batchError(query.error)); }, [query.error]);
  const batch = query.data;
  return <dialog ref={ref} aria-labelledby={titleId}
    className="m-auto max-h-[calc(100svh-2rem)] w-[calc(100%-2rem)] max-w-[950px] overflow-y-auto rounded-md border border-outline-variant bg-white p-0 text-on-surface shadow-2xl backdrop:bg-inverse-surface/40"
    onCancel={(e) => { e.preventDefault(); onClose(); }} onClick={(e) => {
      if (e.target !== e.currentTarget) return;
      const rect = e.currentTarget.getBoundingClientRect();
      if (e.clientX < rect.left || e.clientX > rect.right || e.clientY < rect.top || e.clientY > rect.bottom) onClose();
    }}>
    <h2 id={titleId} className="border-b border-outline-variant p-5 text-2xl font-bold wrap-anywhere">Chi tiết lô {batch?.code}</h2>
    <div className="space-y-5 p-5">
      {query.isPending ? <LoadingSpinner label="Đang tải lô..." /> : query.isError || !batch
        ? <p className="text-sm text-on-surface-variant">{query.error && parseApiError(query.error).status === 403
          ? 'Bạn không có quyền xem lô này.' : 'Không tìm thấy hoặc chưa tải được lô.'}</p>
        : <dl className="space-y-5 text-sm">
          <div><dt className="text-on-surface-variant">Trạng thái</dt><dd className="mt-2"><BatchStatus status={batch.status} /></dd></div>
          {[['Mã đơn', order.data?.code ?? batch.orderId],
            ['Số lượng đặt', order.data ? formatQuantity(order.data.requestedQuantity, unit(batch.unitId)) : 'Chưa có số liệu đối chiếu'],
            ['Số lượng chuẩn bị', formatQuantity(batch.preparedQuantity, unit(batch.unitId))],
            ['Mã chu kỳ sản xuất', batch.productionCycleId ?? 'Chưa gắn'],
            ['Các phiên bản chứng nhận', batch.certificateRevisionIds.join(', ') || 'Chưa gắn'],
            ['Sẵn sàng lúc', formatDateTime(batch.readyAt)]].map(([label, value]) => <div key={label} className="border-b border-outline-variant pb-4">
              <dt className="text-on-surface-variant">{label}</dt><dd className="mt-2 font-medium whitespace-pre-wrap wrap-anywhere">{value}</dd></div>)}
          {order.data && <Link className="inline-block text-link underline" to={'/workspaces/' + workspaceId + '/orders?order=' + encodeURIComponent(batch.orderId)}>Xem đơn cung cấp</Link>}
        </dl>}
      {query.isError && ![403, 404].includes(parseApiError(query.error).status) && <Button onClick={() => void query.refetch()}>Tải lại lô</Button>}
    </div>
    <footer className="border-t border-outline-variant p-5"><Button variant="secondary" onClick={onClose}>Đóng</Button></footer>
  </dialog>;
}

