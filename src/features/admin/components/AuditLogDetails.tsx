import { Code2 } from 'lucide-react';
import { Badge } from '@shared/components/Badge';
import { formatDateTime } from '@shared/utils/format';
import type { AuditLog } from '../types';
import { AdminDialog } from './AdminDialog';
import { auditActionLabel, auditDetailLabel, auditEntityLabel, formatAuditValue, shortAuditId } from './auditLabels';

export function AuditActor({ item }: { item: AuditLog }) {
  if (!item.actorUserId) return <span>Hệ thống</span>;
  const name = item.actorName?.trim() || item.actorEmail?.trim() || 'Người dùng ' + shortAuditId(item.actorUserId);
  return <div className="min-w-0"><p className="font-medium wrap-anywhere">{name}</p>
    {item.actorEmail && item.actorEmail !== name && <p className="mt-1 text-xs wrap-anywhere text-on-surface-variant">{item.actorEmail}</p>}
  </div>;
}

export function AuditScope({ item, companyScope = false }: { item: AuditLog; companyScope?: boolean }) {
  const workspace = item.workspaceName || (item.workspaceId ? 'Không gian chưa xác định' : null);
  if (companyScope) return workspace ? <span className="wrap-anywhere">{workspace}</span> : <Badge size="sm">Cấp công ty</Badge>;
  return <div className="min-w-0"><p className="font-medium wrap-anywhere">{item.companyName || (item.companyId ? 'Công ty chưa xác định' : 'Toàn hệ thống')}</p>
    {workspace && <p className="mt-1 text-xs wrap-anywhere text-on-surface-variant">{workspace}</p>}
  </div>;
}

export function AuditEntity({ item }: { item: AuditLog }) {
  return <div className="min-w-0 space-y-2"><Badge size="sm">{auditEntityLabel(item.entityType)}</Badge>
    <p className="text-sm wrap-anywhere">{item.entityLabel || 'Chưa có tên đối tượng'}</p>
  </div>;
}

export function AuditLogDetails({ item, companyScope, onClose }: { item: AuditLog; companyScope: boolean; onClose: () => void }) {
  const changes = item.details != null && typeof item.details === 'object' && !Array.isArray(item.details)
    ? Object.entries(item.details) : item.details == null ? [] : [['value', item.details] as const];
  const technical = [
    ['Mã nhật ký', item.id], ['Mã hành động gốc', item.action], ['Loại đối tượng gốc', item.entityType],
    ['Mã đối tượng (UUID)', item.entityId], ['Mã người thao tác (UUID)', item.actorUserId],
    ['Mã công ty (UUID)', item.companyId], ['Mã không gian (UUID)', item.workspaceId], ['Mã đối chiếu (correlationId)', item.correlationId],
  ];
  return <AdminDialog title="Chi tiết nhật ký" onClose={onClose}>
    <dl className="grid gap-x-6 gap-y-5 rounded-md border border-outline-variant bg-surface p-4 text-sm sm:grid-cols-2 sm:p-5">
      <div><dt className="mb-2 text-on-surface-variant">Thời điểm</dt><dd>{formatDateTime(item.occurredAt)}</dd></div>
      <div><dt className="mb-2 text-on-surface-variant">Hành động</dt><dd className="font-semibold">{auditActionLabel(item.action)}</dd></div>
      <div><dt className="mb-2 text-on-surface-variant">Người thao tác</dt><dd><AuditActor item={item} /></dd></div>
      <div><dt className="mb-2 text-on-surface-variant">Phạm vi</dt><dd><AuditScope item={item} companyScope={companyScope} /></dd></div>
      <div className="sm:col-span-2"><dt className="mb-2 text-on-surface-variant">Đối tượng</dt><dd><AuditEntity item={item} /></dd></div>
    </dl>
    {changes.length > 0 && <section className="mt-6">
      <h3 className="mb-3 text-base font-bold">Chi tiết thay đổi</h3>
      <dl className="divide-y divide-outline-variant text-sm">
        {changes.map(([key, value]) => {
          const label = Object.hasOwn(item.detailLabels ?? {}, key) ? item.detailLabels?.[key] : undefined;
          return <div key={key} className="grid gap-2 py-3 sm:grid-cols-[minmax(0,1fr)_minmax(0,2fr)]">
            <dt className="text-on-surface-variant">{auditDetailLabel(key)}</dt>
            <dd className="min-w-0 whitespace-pre-wrap wrap-anywhere">{typeof label === 'string' && label.trim() ? label : formatAuditValue(value)}</dd>
          </div>;
        })}
      </dl>
    </section>}
    <details className="mt-6 border-t border-outline-variant pt-4">
      <summary className="cursor-pointer text-sm font-semibold text-on-surface-variant hover:text-link">
        <span className="ml-1 inline-flex items-center gap-2"><Code2 size={16} aria-hidden="true" />Thông tin kỹ thuật</span>
      </summary>
      <dl className="mt-4 space-y-3 rounded-md bg-surface p-4 text-xs">
        {technical.map(([label, value]) => <div key={label}><dt className="text-on-surface-variant">{label}</dt><dd className="mt-1 break-all font-mono">{value || '—'}</dd></div>)}
      </dl>
      <h4 className="mt-4 mb-2 text-sm font-semibold">JSON chi tiết gốc</h4>
      <pre className="max-h-80 overflow-auto rounded-md bg-surface p-4 font-mono text-xs whitespace-pre-wrap break-all">{JSON.stringify(item.details ?? null, null, 2)}</pre>
    </details>
  </AdminDialog>;
}
