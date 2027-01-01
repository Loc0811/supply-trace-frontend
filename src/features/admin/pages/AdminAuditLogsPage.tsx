import { useEffect, useState } from 'react';
import { useAuthStore } from '@core/auth/auth.store';
import { Button } from '@shared/components/Button';
import { PageHeader } from '@shared/components/PageHeader';
import { Table } from '@shared/components/Table';
import { formatDateTime } from '@shared/utils/format';
import { useAuditLogs } from '../api/admin.api';
import { AdminDialog } from '../components/AdminDialog';
import { AuditFilters } from '../components/AuditFilters';
import { AdminQueryError } from '../components/AdminQueryError';
import type { AuditFilter, AuditLog } from '../types';

export function AdminAuditLogsPage({ companyScope = false }: { companyScope?: boolean }) {
  const actor = useAuthStore((state) => state.actor);
  const companyId = companyScope ? actor?.company?.companyId : undefined;
  const [filter, setFilter] = useState<AuditFilter>({});
  const [page, setPage] = useState(0);
  const [selected, setSelected] = useState<AuditLog | null>(null);
  const query = useAuditLogs(companyId, filter, page);
  useEffect(() => { if (query.data && page >= query.data.totalPages) setPage(Math.max(0, query.data.totalPages - 1)); }, [query.data, page]);
  return <div>
    <PageHeader title={companyScope ? 'Nhật ký công ty' : 'Nhật ký hệ thống'} description={companyScope ? 'Tra cứu lịch sử thao tác trong công ty của bạn.' : 'Tra cứu lịch sử thao tác toàn hệ thống hoặc lọc theo công ty.'} />
    {query.data && <p role="status" className="mb-4 text-sm text-on-surface-variant">{new Intl.NumberFormat('vi-VN').format(query.data.totalElements)}{query.data.totalCapped ? '+' : ''} bản ghi{query.data.totalCapped && ' • Hãy thu hẹp bộ lọc để xem kết quả chính xác hơn.'}</p>}
    <AuditFilters key={companyId ?? 'system'} companyId={companyId} onApply={(value) => { setFilter(value); setPage(0); }} />
    {query.isError ? <AdminQueryError error={query.error} onRetry={() => void query.refetch()} /> : <Table caption="Nhật ký thao tác" dataSource={query.data?.content ?? []} rowKey={(item) => item.id} loading={query.isPending} emptyText="Không có nhật ký phù hợp." pagination={{ page, totalPages: query.data?.totalPages ?? 0, onPageChange: setPage }} columns={[
      { key: 'time', title: 'Thời điểm', className: 'min-w-36', render: (item) => formatDateTime(item.occurredAt) },
      { key: 'action', title: 'Hành động', className: 'min-w-48 max-w-64 break-words', render: (item) => <span className="font-semibold">{item.action}</span> },
      { key: 'actor', title: 'Người thao tác', className: 'max-w-48 break-all', render: (item) => item.actorUserId ?? 'Hệ thống' },
      { key: 'scope', title: 'Công ty / Không gian', className: 'max-w-48 break-all', render: (item) => <div className="space-y-1 text-xs"><p>{item.companyId ?? 'Toàn hệ thống'}</p>{item.workspaceId && <p>{item.workspaceId}</p>}</div> },
      { key: 'entity', title: 'Bản ghi', className: 'max-w-48 break-all', render: (item) => <div><p>{item.entityType}</p><p className="mt-1 text-xs text-on-surface-variant">{item.entityId ?? '—'}</p></div> },
      { key: 'details', title: 'Thao tác', render: (item) => <Button variant="secondary" onClick={() => setSelected(item)}>Xem chi tiết</Button> },
    ]} />}
    {selected && <AdminDialog title="Chi tiết nhật ký" onClose={() => setSelected(null)}><dl className="mb-5 space-y-3 text-sm"><div><dt className="text-on-surface-variant">Mã nhật ký</dt><dd className="break-all">{selected.id}</dd></div><div><dt className="text-on-surface-variant">Mã đối chiếu yêu cầu</dt><dd className="break-all">{selected.correlationId ?? '—'}</dd></div></dl><h3 className="mb-2 font-semibold">Nội dung thay đổi</h3><pre className="max-h-96 overflow-auto whitespace-pre-wrap break-all rounded-md bg-surface p-4 text-xs">{JSON.stringify(selected.details, null, 2)}</pre></AdminDialog>}
  </div>;
}
