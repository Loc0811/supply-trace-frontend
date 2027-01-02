import { parseApiError } from '@core/api/problem';
import { useAuthStore } from '@core/auth/auth.store';
import { useUiStore } from '@core/ui/ui.store';
import { useUnits } from '@features/catalog';
import { shippingOptions, useSupplyCandidates } from '@features/procurement';
import { ReceiptForm } from '@features/receiving';
import { Button, Input, LoadingSpinner, Pagination, Select, Table, type TableColumn } from '@shared/components';
import { IconButton } from '@shared/components/IconButton';
import { useDebouncedValue } from '@shared/hooks/useDebouncedValue';
import { formatDateTime, formatQuantity } from '@shared/utils/format';
import { readPage } from '@shared/utils/listQuery';
import { ClipboardCheck, Eye, Search } from 'lucide-react';
import { useEffect, useId, useRef, useState } from 'react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import { batchError, useBatchOrder, useWorkspaceBatch, useWorkspaceBatches } from '../api/batches.api';
import { BatchStatus } from '../components/BatchStatus';
import { batchStatuses, type BatchView } from '../types';

const shippingLabel = (value?: BatchView['shippingResponsibility']) =>
  value ? (shippingOptions[value] ?? value) : '—';

export function WorkspaceBatchesPage() {
  const { workspaceId } = useParams();
  const companyId = useAuthStore((s) => s.actor?.company?.companyId);
  return companyId && workspaceId ? <WorkspaceBatchList key={companyId + ':' + workspaceId} companyId={companyId} workspaceId={workspaceId} /> : null;
}

function WorkspaceBatchList({ companyId, workspaceId }: { companyId: string; workspaceId: string }) {
  const canConfirm = useAuthStore((s) => s.hasWorkspacePermission(workspaceId, 'WORKSPACE:receipt.confirm'));
  const mappings = useSupplyCandidates({ companyId, workspaceId }, true);
  const units = useUnits();
  const [params, setParams] = useSearchParams();
  const q = params.get('q') ?? '';
  const status = params.get('status') ?? '';
  const batchId = params.get('batch');
  const receiveId = params.get('receive');
  const page = readPage(params.get('page'));
  const query = useWorkspaceBatches(companyId, workspaceId, { q, status: status || undefined, page });
  const receiveQuery = useWorkspaceBatch(companyId, workspaceId, canConfirm && receiveId ? receiveId : '');
  const [receivingBatch, setReceivingBatch] = useState<BatchView | null>(null);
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

  const error = query.error || mappings.error || units.error || receiveQuery.error;
  useEffect(() => { if (error) useUiStore.getState().toastError(batchError(error)); }, [error]);

  const product = (b: BatchView) => mappings.data?.find((m) => m.supplierCompanyId === b.supplierCompanyId && m.supplierProductId === b.supplierProductId);
  const unit = (id: string) => units.data?.find((u) => u.id === id)?.code;
  const rows = query.data?.content ?? [];
  const totalPages = query.data?.totalPages ?? 0;

  function update(key: string, value: string, replace = true) {
    const next = new URLSearchParams(params);
    if (key !== 'batch' && key !== 'receive' && key !== 'page') next.delete('page');
    if (value) next.set(key, value); else next.delete(key);
    setParams(next, { replace });
  }

  const activeReceiveBatch = receivingBatch
    ?? (canConfirm && receiveId && receiveQuery.data?.status === 'IN_TRANSIT' ? receiveQuery.data : null);

  const closeReceive = () => {
    setReceivingBatch(null);
    if (receiveId) update('receive', '');
  };

  const columns: TableColumn<BatchView>[] = [
    {
      key: 'batch',
      title: 'Lô / Sản phẩm',
      render: (b) => (
        <div className="max-w-80 wrap-anywhere">
          <button type="button" className="text-left font-semibold text-link hover:underline" onClick={() => update('batch', b.id, false)}>{b.code}</button>
          <p className="mt-1 text-sm text-on-surface-variant">{product(b)?.supplierProductName ?? b.supplierProductId}</p>
        </div>
      ),
    },
    { key: 'supplier', title: 'Nhà cung cấp', render: (b) => <span className="wrap-anywhere">{product(b)?.supplierCompanyName ?? b.supplierCompanyId}</span> },
    { key: 'quantity', title: 'Số lượng chuẩn bị', render: (b) => formatQuantity(b.preparedQuantity, unit(b.unitId)) },
    { key: 'shipping', title: 'Vận chuyển', className: 'whitespace-nowrap', render: (b) => shippingLabel(b.shippingResponsibility) },
    { key: 'status', title: 'Trạng thái', render: (b) => <BatchStatus status={b.status} /> },
    {
      key: 'action',
      title: 'Thao tác',
      render: (b) => (
        <div className="flex items-center gap-1.5">
          <IconButton label="Xem chi tiết" variant="neutral" onClick={() => update('batch', b.id, false)}><Eye aria-hidden="true" /></IconButton>
          {b.status === 'IN_TRANSIT' && canConfirm && (
            <IconButton label="Lập phiếu nhận hàng" variant="neutral" disabled={!units.isSuccess} onClick={() => setReceivingBatch(b)}>
              <ClipboardCheck aria-hidden="true" />
            </IconButton>
          )}
        </div>
      ),
    },
  ];

  return (
    <>
      <header className="mb-8">
        <h1 className="text-3xl font-bold">Lô hàng không gian</h1>
        <p className="mt-3 text-[15px] text-on-surface-variant">Theo dõi lô của các nhà cung cấp và lập phiếu nhận hàng khi lô đang vận chuyển.</p>
      </header>
      <section className="overflow-hidden rounded-md border border-outline-variant bg-white">
        <div className="grid items-end gap-4 p-4 sm:p-6 md:grid-cols-2">
          <div className="relative min-w-0">
            <Input label="Tìm lô" type="search" maxLength={100} value={draft} placeholder="Tìm mã lô, sản phẩm, nhà cung cấp" onChange={(e) => setDraft(e.target.value)} className="ps-11" />
            <Search size={18} aria-hidden="true" className="pointer-events-none absolute bottom-4 left-3.5 text-on-surface-variant" />
          </div>
          <Select label="Trạng thái" placeholder="" value={status} onChange={(e) => update('status', e.target.value)}
            options={[{ value: '', label: 'Tất cả trạng thái' }, ...Object.entries(batchStatuses).map(([value, label]) => ({ value, label }))]} />
        </div>
        {query.error && parseApiError(query.error).status === 403 ? (
          <p className="p-5 text-sm text-on-surface-variant">Bạn không có quyền xem lô của không gian này.</p>
        ) : (
          <Table caption="Danh sách lô của không gian" columns={columns} dataSource={rows} rowKey={(b) => b.id}
            loading={query.isPending} error={query.isError ? 'Chưa tải được danh sách lô.' : undefined} onRetry={() => void query.refetch()} emptyText="Chưa có lô phù hợp." />
        )}
        <div className="p-5"><Pagination page={page} totalPages={totalPages} onPageChange={(p) => update('page', String(p))} /></div>
      </section>
      {(mappings.isError || units.isError) && (
        <Button variant="secondary" className="mt-4" onClick={() => { void mappings.refetch(); void units.refetch(); }}>
          Tải lại thông tin sản phẩm
        </Button>
      )}
      {batchId && (
        <WorkspaceBatchDialog
          key={batchId}
          companyId={companyId}
          workspaceId={workspaceId}
          batchId={batchId}
          unit={unit}
          canConfirm={canConfirm && units.isSuccess}
          onReceive={(batch) => {
            update('batch', '');
            setReceivingBatch(batch);
          }}
          onClose={() => update('batch', '')}
        />
      )}
      {activeReceiveBatch && (
        <ReceiptForm
          scope={{ companyId, workspaceId }}
          batch={activeReceiveBatch}
          unit={units.data?.find((u) => u.id === activeReceiveBatch.unitId)}
          onClose={closeReceive}
        />
      )}
    </>
  );
}

function WorkspaceBatchDialog({ companyId, workspaceId, batchId, unit, canConfirm, onReceive, onClose }: {
  companyId: string;
  workspaceId: string;
  batchId: string;
  unit: (id: string) => string | undefined;
  canConfirm: boolean;
  onReceive: (batch: BatchView) => void;
  onClose: () => void;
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
  return (
    <dialog ref={ref} aria-labelledby={titleId}
      className="m-auto max-h-[calc(100svh-2rem)] w-[calc(100%-2rem)] max-w-[950px] overflow-y-auto rounded-md border border-outline-variant bg-white p-0 text-on-surface shadow-2xl backdrop:bg-inverse-surface/40"
      onCancel={(e) => { e.preventDefault(); onClose(); }}
      onClick={(e) => {
        if (e.target !== e.currentTarget) return;
        const rect = e.currentTarget.getBoundingClientRect();
        if (e.clientX < rect.left || e.clientX > rect.right || e.clientY < rect.top || e.clientY > rect.bottom) onClose();
      }}>
      <h2 id={titleId} className="border-b border-outline-variant p-5 text-2xl font-bold wrap-anywhere">Chi tiết lô {batch?.code}</h2>
      <div className="space-y-5 p-5">
        {query.isPending ? <LoadingSpinner label="Đang tải lô..." /> : query.isError || !batch ? (
          <p className="text-sm text-on-surface-variant">{query.error && parseApiError(query.error).status === 403
            ? 'Bạn không có quyền xem lô này.' : 'Không tìm thấy hoặc chưa tải được lô.'}</p>
        ) : (
          <dl className="space-y-5 text-sm">
            <div><dt className="text-on-surface-variant">Trạng thái</dt><dd className="mt-2"><BatchStatus status={batch.status} /></dd></div>
            {[['Mã đơn', order.data?.code ?? batch.orderId],
              ['Bên lo vận chuyển', shippingLabel(batch.shippingResponsibility)],
              ['Số lượng đặt', order.data ? formatQuantity(order.data.requestedQuantity, unit(batch.unitId)) : 'Chưa có số liệu đối chiếu'],
              ['Số lượng chuẩn bị', formatQuantity(batch.preparedQuantity, unit(batch.unitId))],
              ['Mã chu kỳ sản xuất', batch.productionCycleId ?? 'Chưa gắn'],
              ['Các phiên bản chứng nhận', batch.certificateRevisionIds.join(', ') || 'Chưa gắn'],
              ['Sẵn sàng lúc', formatDateTime(batch.readyAt)]].map(([label, value]) => (
              <div key={label} className="border-b border-outline-variant pb-4">
                <dt className="text-on-surface-variant">{label}</dt>
                <dd className="mt-2 font-medium whitespace-pre-wrap wrap-anywhere">{value}</dd>
              </div>
            ))}
            {batch.status === 'READY' && batch.shippingResponsibility && (
              <p role="status" className="rounded-md bg-surface px-4 py-3 text-sm text-on-surface-variant">
                {batch.shippingResponsibility === 'BUYER_PICKUP'
                  ? 'Bên mua phụ trách tổ chức chuyến đến lấy hàng tại mục Chuyến công ty (tự chở bằng đội xe nội bộ hoặc mời/đấu thầu nhà xe thứ 3).'
                  : 'Nhà cung cấp phụ trách tổ chức chuyến giao hàng đến kho không gian (tự chở hoặc thuê nhà xe thứ 3).'}
              </p>
            )}
            {order.data && (
              <Link className="inline-block text-link underline" to={'/workspaces/' + workspaceId + '/orders?order=' + encodeURIComponent(batch.orderId)}>
                Xem đơn cung cấp
              </Link>
            )}
          </dl>
        )}
        {query.isError && ![403, 404].includes(parseApiError(query.error).status) && <Button onClick={() => void query.refetch()}>Tải lại lô</Button>}
      </div>
      <footer className="flex flex-wrap justify-between gap-3 border-t border-outline-variant p-5">
        <Button variant="secondary" onClick={onClose}>Đóng</Button>
        {batch && batch.status === 'IN_TRANSIT' && canConfirm && (
          <Button onClick={() => onReceive(batch)}>
            <ClipboardCheck size={16} aria-hidden="true" />Lập phiếu nhận hàng
          </Button>
        )}
      </footer>
    </dialog>
  );
}
