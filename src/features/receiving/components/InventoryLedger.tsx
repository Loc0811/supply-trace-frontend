import { useState } from 'react';
import { parseApiError } from '@core/api/problem';
import { Button, LoadingSpinner, Pagination, Select, Table, type TableColumn } from '@shared/components';
import { formatDateTime, formatQuantity } from '@shared/utils/format';
import { useInventoryEntries, useInventorySummary, useReceivingError } from '../api/receiving.api';
import type { InventoryEntry, ReceivingScope } from '../types';
import { ReceiptDetails } from './ReceiptDetails';

export function InventoryLedger({ scope }: { scope: ReceivingScope }) {
  const summary = useInventorySummary(scope), entries = useInventoryEntries(scope), [product, setProduct] = useState(''), [page, setPage] = useState(0), [selected, setSelected] = useState<InventoryEntry | null>(null);
  useReceivingError(summary.error || entries.error);
  const groups = summary.data?.groups ?? [], rows = (entries.data ?? []).filter((e) => !product || e.workspaceProductId === product), totalPages = Math.ceil(rows.length / 10), activePage = Math.min(page, Math.max(0, totalPages - 1));
  const products = [...new Map(groups.map((g) => [g.workspace_product_id, { value: g.workspace_product_id, label: g.product_code + ' • ' + g.product_name }])).values()];
  const columns: TableColumn<InventoryEntry>[] = [
    { key: 'receipt', title: 'Phiếu', render: (e) => <button className="min-h-11 text-left text-link underline wrap-anywhere" onClick={() => setSelected(e)}>{e.receiptId}</button> },
    { key: 'batch', title: 'Lô', render: (e) => <span className="wrap-anywhere">{e.batchId}</span> },
    { key: 'product', title: 'Sản phẩm', render: (e) => groups.find((g) => g.workspace_product_id === e.workspaceProductId)?.product_name ?? e.workspaceProductId },
    { key: 'time', title: 'Ngày nhận', render: (e) => formatDateTime(e.recordedAt) },
    { key: 'quantity', title: 'Nhập kho', render: (e) => formatQuantity(e.quantity, groups.find((g) => g.workspace_product_id === e.workspaceProductId && g.unit_id === e.unitId)?.unit_code) },
  ];
  const neutral = (e: unknown, retry: () => void) => <div className="space-y-3 p-5"><p className="text-sm text-on-surface-variant">{parseApiError(e).status === 403 ? 'Bạn không có quyền xem mục này.' : 'Chưa tải được dữ liệu nhập kho.'}</p>{parseApiError(e).status !== 403 && <Button variant="secondary" onClick={retry}>Thử lại</Button>}</div>;
  return <div className="space-y-6"><section aria-label="Tổng lượng đã nhập kho" className="grid gap-4 md:grid-cols-3">
    {summary.isPending ? <LoadingSpinner label="Đang tải tổng hợp..." /> : summary.isError ? neutral(summary.error, () => void summary.refetch()) : groups.length ? groups.map((g) => <div key={g.workspace_product_id + g.unit_id} className="min-w-0 rounded-md border border-outline-variant bg-white p-5"><p className="text-sm text-on-surface-variant wrap-anywhere">{g.product_code} • {g.product_name}</p><p className="mt-3 text-2xl font-bold">{formatQuantity(g.total_received_quantity, g.unit_code)}</p></div>) : <p className="text-sm text-on-surface-variant">Chưa có lượng nhập kho.</p>}
  </section><section className="overflow-hidden rounded-md border border-outline-variant bg-white"><header className="space-y-4 p-5"><h2 className="text-lg font-semibold">Lịch sử nhập</h2><Select label="Lọc theo sản phẩm" placeholder="" value={product} onChange={(e) => { setProduct(e.target.value); setPage(0); }} options={[{ value: '', label: 'Tất cả sản phẩm' }, ...products]} /><p className="text-sm text-on-surface-variant">Sổ nhập bất biến. Phiếu từ chối toàn bộ không tạo dòng nhập kho.</p></header>
    {entries.isError ? neutral(entries.error, () => void entries.refetch()) : <Table caption="Sổ nhập kho bất biến" columns={columns} dataSource={rows.slice(activePage * 10, activePage * 10 + 10)} rowKey={(e) => e.id} loading={entries.isPending} emptyText="Chưa có bản ghi nhập kho phù hợp." />}
    <footer className="p-5"><Pagination page={activePage} totalPages={totalPages} onPageChange={setPage} /></footer>
  </section>{selected && <ReceiptDetails scope={scope} id={selected.receiptId} unitCode={groups.find((g) => g.unit_id === selected.unitId)?.unit_code} onClose={() => setSelected(null)} />}</div>;
}
