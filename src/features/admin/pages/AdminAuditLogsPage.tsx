import { useAuthStore } from '@core/auth/auth.store';
import { IconButton } from '@shared/components/IconButton';
import { PageHeader } from '@shared/components/PageHeader';
import { Table } from '@shared/components/Table';
import { formatDateTime } from '@shared/utils/format';
import { Eye } from 'lucide-react';
import { useEffect, useState } from 'react';
import { useAuditLogs } from '../api/admin.api';
import { AdminQueryError } from '../components/AdminQueryError';
import { AuditFilters } from '../components/AuditFilters';
import { AuditActor, AuditEntity, AuditLogDetails, AuditScope } from '../components/AuditLogDetails';
import { auditActionLabel } from '../components/auditLabels';
import type { AuditFilter, AuditLog } from '../types';

export function AdminAuditLogsPage({ companyScope = false }: { companyScope?: boolean }) {
  const companyId = useAuthStore((state) => companyScope ? state.actor?.company?.companyId : undefined);
  if (companyScope && !companyId) return null;
  return <AuditLogs key={companyId ?? 'system'} companyId={companyId} companyScope={companyScope} />;
}

function AuditLogs({ companyId, companyScope }: { companyId?: string; companyScope: boolean }) {
  const [filter, setFilter] = useState<AuditFilter>({});
  const [page, setPage] = useState(0);
  const [selected, setSelected] = useState<AuditLog | null>(null);
  const query = useAuditLogs(companyId, filter, page);
  useEffect(() => { if (query.data && page >= query.data.totalPages) setPage(Math.max(0, query.data.totalPages - 1)); }, [query.data, page]);
  return <div>
    <PageHeader title={companyScope ? 'Nhật ký công ty' : 'Nhật ký hệ thống'} description={companyScope ? 'Tra cứu lịch sử thao tác trong công ty của bạn.' : 'Tra cứu lịch sử thao tác toàn hệ thống hoặc lọc theo công ty.'} />
    <AuditFilters companyId={companyId} onApply={(value) => { setFilter(value); setPage(0); }} />
    {query.data && <p role="status" className="mb-4 text-sm text-on-surface-variant">{new Intl.NumberFormat('vi-VN').format(query.data.totalElements)}{query.data.totalCapped ? '+' : ''} bản ghi{query.data.totalCapped && ' • Hãy thu hẹp bộ lọc để xem kết quả chính xác hơn.'}</p>}
    {query.isError ? <AdminQueryError error={query.error} onRetry={() => void query.refetch()} /> : <Table caption="Nhật ký thao tác" dataSource={query.data?.content ?? []} rowKey={(item) => item.id} loading={query.isPending} emptyText="Không có nhật ký phù hợp." pagination={{ page, totalPages: query.data?.totalPages ?? 0, onPageChange: setPage }} columns={[
      { key: 'time', title: 'Thời điểm', className: 'min-w-36 whitespace-nowrap align-top', render: (item) => formatDateTime(item.occurredAt) },
      { key: 'action', title: 'Hành động', className: 'min-w-52 max-w-72 align-top', render: (item) => <span className="font-semibold">{auditActionLabel(item.action)}</span> },
      { key: 'actor', title: 'Người thao tác', className: 'min-w-44 max-w-64 align-top', render: (item) => <AuditActor item={item} /> },
      { key: 'scope', title: 'Phạm vi', className: 'min-w-40 max-w-60 align-top', render: (item) => <AuditScope item={item} companyScope={companyScope} /> },
      { key: 'entity', title: 'Đối tượng', className: 'min-w-44 max-w-64 align-top', render: (item) => <AuditEntity item={item} /> },
      { key: 'details', title: 'Thao tác', className: "whitespace-nowrap align-top", render: (item) => <IconButton label={"Xem chi tiết"} variant={'neutral'} onClick={() => setSelected(item)}><Eye aria-hidden="true" /></IconButton> },
    ]} />}
    {selected && <AuditLogDetails item={selected} companyScope={companyScope} onClose={() => setSelected(null)} />}
  </div>;
}
