import { parseApiError } from '@core/api/problem';
import { useAuthStore } from '@core/auth/auth.store';
import { useUiStore } from '@core/ui/ui.store';
import { supplierProducts, useProducts, useUnits } from '@features/catalog';
import { shippingOptions } from '@features/procurement';
import { Button, Input, LoadingSpinner, Pagination, Select, Table, type TableColumn } from '@shared/components';
import { IconButton } from '@shared/components/IconButton';
import { useDebouncedValue } from '@shared/hooks/useDebouncedValue';
import { formatDateTime, formatQuantity } from '@shared/utils/format';
import { readPage } from '@shared/utils/listQuery';
import { Eye, Pencil, Search, X } from 'lucide-react';
import { useEffect, useId, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { batchError, useBatchOrder, useSupplierBatch, useSupplierBatches } from '../api/batches.api';
import { BatchPreparationForm } from '../components/BatchPreparationForm';
import { BatchReadiness } from '../components/BatchReadiness';
import { BatchStatus } from '../components/BatchStatus';
import { batchStatuses, type BatchView } from '../types';

const shippingLabel = (value?: BatchView['shippingResponsibility']) =>
  value ? (shippingOptions[value] ?? value) : '—';

export function SupplierBatchesPage() {
  const companyId = useAuthStore((s) => s.actor?.company?.companyId);
  return companyId ? <BatchList key={companyId} companyId={companyId} /> : null;
}

function BatchList({ companyId }: { companyId: string }) {
  const canManageBatch = useAuthStore((s) => s.hasCompanyPermission('COMPANY:batch.manage'));
  const [params, setParams] = useSearchParams();
  const products = useProducts(supplierProducts(companyId), null);
  const units = useUnits();
  const q = params.get('q') ?? '', status = params.get('status') ?? '', batchId = params.get('batch');
  const page = readPage(params.get('page'));
  const query = useSupplierBatches(companyId, { q, status: status || undefined, page });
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
  const error = query.error || products.error || units.error;
  useEffect(() => {
    if (error) useUiStore.getState().toastError(batchError(error));
  }, [error]);
  const byId = new Map(products.data?.items.map((p) => [p.id, p]));
  const byUnit = new Map(units.data?.map((u) => [u.id, u]));
  const filtered = query.data?.content ?? [];
  const totalPages = query.data?.totalPages ?? 0;
  function update(key: string, value: string, replace = true) {
    const next = new URLSearchParams(params);
    if (key !== 'batch' && key !== 'page') next.delete('page');
    if (value) next.set(key, value); else next.delete(key);
    setParams(next, { replace });
  }
  const columns: TableColumn<BatchView>[] = [
    { key: 'product', title: 'Lô / Sản phẩm', className: 'min-w-60', render: (b) => <div className="max-w-80 wrap-anywhere">
      <button type="button" className="text-left font-semibold text-link hover:underline" onClick={() => update('batch', b.id, false)}>{b.code}</button>
      <p className="mt-1.5 text-sm text-on-surface-variant">{byId.get(b.supplierProductId)?.name ?? b.supplierProductId}</p></div> },
    { key: 'quantity', title: 'Số lượng chuẩn bị', render: (b) => formatQuantity(b.preparedQuantity, byUnit.get(b.unitId)?.code) },
    { key: 'shipping', title: 'Vận chuyển', className: 'whitespace-nowrap', render: (b) => shippingLabel(b.shippingResponsibility) },
    { key: 'status', title: 'Trạng thái', render: (b) => <BatchStatus status={b.status} /> },
    { key: 'certificates', title: 'Chứng nhận', render: (b) => b.certificateRevisionIds.length + ' bản' },
    { key: 'action', title: 'Thao tác', render: (b) => <IconButton label={canManageBatch && b.status === 'PREPARING' ? 'Chuẩn bị lô' : 'Xem chi tiết'} variant={'neutral'} onClick={() => update('batch', b.id, false)}>{canManageBatch && b.status === 'PREPARING' ? <Pencil aria-hidden="true" /> : <Eye aria-hidden="true" />}</IconButton> },
  ];
  return <>
    <header className="mb-8">
      <h1 className="text-3xl font-bold">Lô cung cấp</h1>
      <p className="mt-3 text-[15px] text-on-surface-variant">Theo dõi lô hàng, gắn chu kỳ sản xuất và chứng nhận trước khi giao.</p>
    </header>
    <section className="overflow-hidden rounded-md border border-outline-variant bg-white">
      <div className="grid items-end gap-4 p-4 sm:p-6 md:grid-cols-[minmax(0,2fr)_minmax(180px,1fr)]">
        <div className="relative min-w-0"><Input label="Tìm lô" type="search" maxLength={100} placeholder="Tìm mã lô hoặc tên sản phẩm" value={draft} onChange={(e) => setDraft(e.target.value)} className="ps-11" /><Search size={18} aria-hidden="true" className="pointer-events-none absolute bottom-4 left-3.5 text-on-surface-variant" /></div>
        <Select label="Trạng thái" placeholder="" value={status} options={[{ value: '', label: 'Tất cả trạng thái' },
          ...Object.entries(batchStatuses).map(([value, label]) => ({ value, label }))]} onChange={(e) => update('status', e.target.value)} />
      </div>
      <Table caption="Danh sách lô cung cấp" columns={columns} dataSource={filtered} rowKey={(b) => b.id}
        loading={query.isPending} error={query.isError ? 'Chưa tải được danh sách lô.' : undefined}
        onRetry={query.error && parseApiError(query.error).status === 403 ? undefined : () => void query.refetch()}
        emptyText={q || status ? 'Không tìm thấy lô phù hợp.' : 'Chưa có lô cung cấp. Lô được tạo khi nhà cung cấp được chọn cho đơn.'} />
      <footer className="flex flex-wrap items-center justify-between gap-4 p-4 sm:px-6">
        <p role="status" className="text-sm text-on-surface-variant">{query.data?.totalElements ?? 0} lô</p>
        <Pagination page={page} totalPages={totalPages} onPageChange={(p) => update('page', String(p))} />
      </footer>
    </section>
    {(products.isError || units.isError) && <Button className="mt-4" variant="secondary" onClick={() => { void products.refetch(); void units.refetch(); }}>
      Tải lại tên sản phẩm và đơn vị
    </Button>}
    {batchId && <BatchDialog key={batchId} companyId={companyId} batchId={batchId} canManage={canManageBatch} workspaceId={params.get('workspace') ?? undefined} onClose={() => update('batch', '')}
      productName={(id) => byId.get(id)?.name} unit={(id) => byUnit.get(id)} />}
  </>;
}

function BatchDialog({ companyId, batchId, canManage, onClose, productName, unit, workspaceId }: {
  companyId: string; batchId: string; canManage: boolean; onClose: () => void;
  workspaceId?: string;
  productName: (id: string) => string | undefined; unit: (id: string) => { code: string; allowsFraction: boolean } | undefined;
}) {
  const query = useSupplierBatch(companyId, batchId);
  const workspaces = useAuthStore((s) => s.actor?.workspaces);
  const workspaceIds = [...new Set([...(workspaceId ? [workspaceId] : []), ...(workspaces?.map((w) => w.id) ?? [])])];
  const order = useBatchOrder(companyId, query.data?.orderId ?? '', workspaceIds);
  const dialog = useRef<HTMLDialogElement>(null);
  const [busy, setBusy] = useState(false);
  const [dirty, setDirty] = useState(false);
  const titleId = useId();
  useEffect(() => {
    const el = dialog.current;
    const previous = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    if (el && !el.open) el.showModal();
    return () => { if (el?.open) el.close(); if (previous?.isConnected) previous.focus(); };
  }, []);
  useEffect(() => { if (query.error) useUiStore.getState().toastError(batchError(query.error)); }, [query.error]);
  const batch = query.data;
  return <dialog ref={dialog} aria-labelledby={titleId} aria-busy={busy}
    className="m-auto max-h-[calc(100svh-2rem)] w-[calc(100%-2rem)] max-w-[950px] overflow-y-auto rounded-md border border-outline-variant bg-white p-0 text-on-surface shadow-2xl backdrop:bg-inverse-surface/40"
    onCancel={(e) => { if (e.target !== e.currentTarget) return; e.preventDefault(); if (!busy) onClose(); }} onClick={(e) => {
      if (busy || e.target !== e.currentTarget) return;
      const rect = e.currentTarget.getBoundingClientRect();
      if (e.clientX < rect.left || e.clientX > rect.right || e.clientY < rect.top || e.clientY > rect.bottom) onClose();
    }}>
    <header className="flex items-start justify-between gap-4 border-b border-outline-variant p-4 sm:px-8 sm:py-6">
      <div className="min-w-0"><h2 id={titleId} className="text-2xl font-bold wrap-anywhere">Chi tiết lô {batch?.code}</h2>
        {batch && <p className="mt-3 text-sm wrap-anywhere text-on-surface-variant">{productName(batch.supplierProductId) ?? batch.supplierProductId}</p>}</div>
      <Button variant="secondary" className="shrink-0 p-2!" disabled={busy} onClick={onClose} aria-label="Đóng chi tiết lô"><X size={20} /></Button>
    </header>
    <div className="space-y-7 p-4 sm:p-8">
      {query.isPending ? <LoadingSpinner label="Đang tải lô..." /> : query.isError || !batch
        ? <p role="status" className="text-sm text-on-surface-variant">{query.error && parseApiError(query.error).status === 403
          ? 'Bạn không có quyền xem lô này.' : 'Không tìm thấy hoặc chưa tải được thông tin lô.'}</p>
        : <>
          <dl className="grid gap-5 border-b border-outline-variant pb-6 text-sm sm:grid-cols-2">
            <div><dt className="text-on-surface-variant">Trạng thái</dt><dd className="mt-2"><BatchStatus status={batch.status} /></dd></div>
            <div><dt className="text-on-surface-variant">Mã đơn cung cấp</dt><dd className="mt-2 font-medium wrap-anywhere">{order.data?.code ?? batch.orderId}</dd></div>
            <div><dt className="text-on-surface-variant">Bên lo vận chuyển</dt><dd className="mt-2 font-medium">{shippingLabel(batch.shippingResponsibility)}</dd></div>
            {batch.readyAt && <div><dt className="text-on-surface-variant">Sẵn sàng lúc</dt><dd className="mt-2">{formatDateTime(batch.readyAt)}</dd></div>}
            {batch.cancelledAt && <div><dt className="text-on-surface-variant">Hủy lúc</dt><dd className="mt-2">{formatDateTime(batch.cancelledAt)}</dd></div>}
          </dl>
          {batch.status === 'READY' && batch.shippingResponsibility && (
            <p role="status" className="rounded-md bg-surface px-4 py-3 text-sm text-on-surface-variant">
              {batch.shippingResponsibility === 'SUPPLIER_ARRANGED'
                ? 'Công ty bạn phụ trách tổ chức chuyến giao hàng tại mục Chuyến công ty (tự chở bằng đội xe nội bộ hoặc mời/đấu thầu nhà xe thứ 3).'
                : 'Bên mua phụ trách tổ chức chuyến đến lấy hàng (tự chở hoặc thuê nhà xe thứ 3). Công ty bạn không cần tạo chuyến cho lô này.'}
            </p>
          )}
          <BatchPreparationForm key={batch.id} companyId={companyId} batch={batch} unit={unit(batch.unitId)} onBusyChange={setBusy}
            onDirtyChange={setDirty} disabled={busy} readOnly={!canManage} />
          <BatchReadiness companyId={companyId} batch={batch} unit={unit(batch.unitId)} order={order}
            disabled={busy} dirty={dirty} readOnly={!canManage} onBusyChange={setBusy} />
        </>}
      {query.isError && ![403, 404].includes(parseApiError(query.error).status) &&
        <Button variant="secondary" onClick={() => void query.refetch()}>Tải lại lô</Button>}
    </div>
    <footer className="border-t border-outline-variant p-4 sm:px-8"><Button variant="secondary" className="sm:w-36" disabled={busy} onClick={onClose}>Đóng</Button></footer>
  </dialog>;
}

