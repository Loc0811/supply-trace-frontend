import { parseApiError } from '@core/api/problem';
import { useAuthStore } from '@core/auth/auth.store';
import { useUiStore } from '@core/ui/ui.store';
import { batchStatuses, useWorkspaceBatches, type BatchView } from '@features/batches';
import { useUnits } from '@features/catalog';
import { Button, Pagination, Table, type TableColumn } from '@shared/components';
import { IconButton } from '@shared/components/IconButton';
import { formatDateTime, formatQuantity } from '@shared/utils/format';
import { ClipboardCheck } from 'lucide-react';
import { useEffect, useState } from 'react';
import { useParams, useSearchParams } from 'react-router-dom';
import { receivingError, useReceipts, useReceivingError } from '../api/receiving.api';
import { InventoryLedger } from '../components/InventoryLedger';
import { ReceiptDetails } from '../components/ReceiptDetails';
import { ReceiptForm } from '../components/ReceiptForm';
import type { ReceiptView, ReceivingScope } from '../types';

export function ReceivingPage() {
  const { workspaceId } = useParams(), companyId = useAuthStore((s) => s.actor?.company?.companyId);
  return companyId && workspaceId ? <Receiving key={companyId + workspaceId} scope={{ companyId, workspaceId }} /> : null;
}
function Receiving({ scope }: { scope: ReceivingScope }) {
  const canViewInventory = useAuthStore((s) => s.hasWorkspacePermission(scope.workspaceId, 'WORKSPACE:inventory.view'));
  const [params, setParams] = useSearchParams(), tab = params.get('tab') ?? 'incoming';
  const navTabs = [['incoming', 'Chờ nhận'], ['receipts', 'Phiếu nhận'], ...(canViewInventory ? [['inventory', 'Sổ nhập và tổng hợp']] : [])];
  return <><header className="mb-6"><h1 className="text-3xl font-bold">{tab === 'inventory' ? 'Sổ nhập và tổng hợp' : tab === 'receipts' ? 'Phiếu nhận hàng' : 'Tiếp nhận hàng'}</h1><p className="mt-3 text-sm text-on-surface-variant">Dữ liệu trong phạm vi không gian của bạn. Phiếu đã chốt và sổ nhập kho không thể sửa hoặc xóa.</p></header>
    <nav aria-label="Điều hướng nhận hàng" className="mb-6 flex flex-wrap gap-3">{navTabs.map(([value, label]) => <Button key={value} variant={tab === value ? 'primary' : 'secondary'} aria-pressed={tab === value} onClick={() => { const next = new URLSearchParams(params); next.set('tab', value); setParams(next); }}>{label}</Button>)}</nav>
    {tab === 'inventory' ? canViewInventory ? <InventoryLedger scope={scope} /> : <p role="status" className="rounded-md border border-outline-variant bg-white p-6 text-sm text-on-surface-variant">Bạn không có quyền xem sổ nhập và tổng hợp kho.</p>
      : tab === 'receipts' ? <Receipts scope={scope} /> : <Incoming scope={scope} />}
  </>;
}
function Incoming({ scope }: { scope: ReceivingScope }) {
  const [page, setPage] = useState(0);
  const batches = useWorkspaceBatches(scope.companyId, scope.workspaceId, { page, status: ['READY', 'ALLOCATED', 'IN_TRANSIT'] }), units = useUnits();
  const canConfirm = useAuthStore((s) => s.hasWorkspacePermission(scope.workspaceId, 'WORKSPACE:receipt.confirm'));
  const [selected, setSelected] = useState<BatchView | null>(null);
  useEffect(() => { const error = batches.error || units.error; if (error) useUiStore.getState().toastError(receivingError(error)); }, [batches.error, units.error]);
  const columns: TableColumn<BatchView>[] = [
    { key: 'code', title: 'Mã lô', render: (b) => b.code },
    { key: 'supplier', title: 'Nhà cung cấp', render: (b) => <span className="wrap-anywhere">{b.supplierCompanyId}</span> },
    { key: 'quantity', title: 'Lượng chuẩn bị', render: (b) => formatQuantity(b.preparedQuantity, units.data?.find((u) => u.id === b.unitId)?.code) },
    { key: 'state', title: 'Trạng thái', render: (b) => batchStatuses[b.status] ?? b.status },
    { key: 'action', title: 'Thao tác', render: (b) => b.status === 'IN_TRANSIT' && canConfirm ? <IconButton label={"Lập phiếu nhận hàng"} variant={'neutral'} disabled={!units.isSuccess} onClick={() => setSelected(b)}><ClipboardCheck aria-hidden="true" /></IconButton> : null },
  ];
  return <>
    <section className="overflow-hidden rounded-md border border-outline-variant bg-white"><h2 className="p-5 text-lg font-semibold">Lịch nhận hàng</h2>
      {batches.isError ? <div className="space-y-3 p-5"><p className="text-sm text-on-surface-variant">{parseApiError(batches.error).status === 403 ? 'Bạn không có quyền xem lô hàng.' : 'Chưa tải được lịch nhận.'}</p>{parseApiError(batches.error).status !== 403 && <Button variant="secondary" onClick={() => void batches.refetch()}>Thử lại</Button>}</div> :
        <Table caption="Lô hàng trong không gian" columns={columns} dataSource={batches.data?.content ?? []} rowKey={(b) => b.id} loading={batches.isPending} emptyText="Chưa có lô chờ nhận." />}
      <footer className="p-5"><Pagination page={page} totalPages={batches.data?.totalPages ?? 0} onPageChange={setPage} /></footer>
    </section>
    {selected && <ReceiptForm scope={scope} batch={selected} unit={units.data?.find((u) => u.id === selected.unitId)} onClose={() => setSelected(null)} />}
  </>;
}

function Receipts({ scope }: { scope: ReceivingScope }) {
  const [page, setPage] = useState(0), [selected, setSelected] = useState<ReceiptView | null>(null), query = useReceipts(scope, page), units = useUnits();
  useReceivingError(query.error || units.error);
  const code = (id: string) => units.data?.find((u) => u.id === id)?.code;
  const columns: TableColumn<ReceiptView>[] = [
    { key: 'receipt', title: 'Phiếu', render: (r) => <button className="min-h-11 text-left text-link underline wrap-anywhere" onClick={() => setSelected(r)}>{r.id}</button> },
    { key: 'batch', title: 'Lô', render: (r) => <span className="wrap-anywhere">{r.batchId}</span> },
    { key: 'expected', title: 'Dự kiến', render: (r) => formatQuantity(r.expectedQuantity, code(r.unitId)) },
    { key: 'received', title: 'Thực nhận', render: (r) => formatQuantity(r.receivedQuantity, code(r.unitId)) },
    { key: 'shortage', title: 'Thiếu', render: (r) => formatQuantity(r.shortageQuantity, code(r.unitId)) },
    { key: 'time', title: 'Ngày nhận', render: (r) => formatDateTime(r.receivedAt) },
    { key: 'pod', title: 'Minh chứng', render: (r) => r.podFileIds.length + ' ảnh' },
  ];
  return <section className="overflow-hidden rounded-md border border-outline-variant bg-white"><h2 className="p-5 text-lg font-semibold">Danh sách phiếu nhận</h2>
    {query.isError ? <div className="space-y-3 p-5"><p className="text-sm text-on-surface-variant">{parseApiError(query.error).status === 403 ? 'Bạn không có quyền xem phiếu nhận.' : 'Chưa tải được danh sách phiếu.'}</p>{parseApiError(query.error).status !== 403 && <Button variant="secondary" onClick={() => void query.refetch()}>Thử lại</Button>}</div> :
      <Table caption="Phiếu nhận bất biến" columns={columns} dataSource={query.data?.content ?? []} rowKey={(r) => r.id} loading={query.isPending} emptyText="Chưa có phiếu nhận." />}
    <footer className="p-5"><Pagination page={page} totalPages={query.data?.totalPages ?? 0} onPageChange={setPage} /></footer>
    {selected && <ReceiptDetails scope={scope} id={selected.id} unitCode={code(selected.unitId)} onClose={() => setSelected(null)} />}
  </section>;
}
