import { useEffect, useId, useRef } from 'react';
import { KeyRound, RefreshCw, X } from 'lucide-react';
import { Badge, type BadgeVariant } from '@shared/components/Badge';
import { Button } from '@shared/components/Button';
import { Table } from '@shared/components/Table';
import { formatDateTime } from '@shared/utils/format';
import type { useOwnershipTransfers } from '../api/ownership.api';
import type { OwnershipTransferView } from '../types';
import { CompanyQueryError } from './CompanyQueryError';

const statuses: Record<OwnershipTransferView['status'], { label: string; variant: BadgeVariant }> = {
  PENDING: { label: 'Chờ chấp nhận', variant: 'warning' },
  ACCEPTED: { label: 'Đã chuyển quyền', variant: 'success' },
  REJECTED: { label: 'Đã từ chối', variant: 'danger' },
  CANCELLED: { label: 'Đã hủy', variant: 'neutral' },
  EXPIRED: { label: 'Hết hạn', variant: 'neutral' },
};

export function OwnershipTransferPanel({ pending, userId, busy, onAction }: {
  pending?: OwnershipTransferView; userId?: string; busy: boolean;
  onAction: (action: 'accept' | 'reject' | 'cancel') => void;
}) {
  if (!pending) return null;
  const recipient = pending.toUserId === userId;
  const sender = pending.fromUserId === userId;
  return <section aria-label="Yêu cầu chuyển quyền đang chờ" className="mb-6 flex flex-wrap items-center gap-4 rounded-md border border-outline-variant bg-primary-container/40 p-4">
    <KeyRound size={21} className="shrink-0 text-link" aria-hidden="true" />
    <p className="min-w-0 flex-1 basis-72 break-words text-sm leading-6">
      {recipient ? <><strong>{pending.fromUserName}</strong> đề nghị bạn nhận quyền sở hữu công ty (hết hạn {formatDateTime(pending.expiresAt)}).</>
        : sender ? <>Đang chờ <strong>{pending.toUserName}</strong> chấp nhận chuyển quyền sở hữu (hết hạn {formatDateTime(pending.expiresAt)}). Trong thời gian chờ không thể gửi thêm yêu cầu khác.</>
          : <>Đang chờ <strong>{pending.toUserName}</strong> nhận quyền sở hữu từ <strong>{pending.fromUserName}</strong> (hết hạn {formatDateTime(pending.expiresAt)}).</>}
    </p>
    {(recipient || sender) && <div className="flex flex-wrap gap-3">
      {recipient && <><Button disabled={busy} onClick={() => onAction('accept')}>Chấp nhận chuyển quyền</Button><Button variant="secondary" disabled={busy} onClick={() => onAction('reject')}>Từ chối</Button></>}
      {sender && <Button variant="secondary" disabled={busy} onClick={() => onAction('cancel')}>Hủy yêu cầu</Button>}
    </div>}
  </section>;
}

export function OwnershipHistoryDialog({ query, busy, onClose }: {
  query: ReturnType<typeof useOwnershipTransfers>; busy: boolean; onClose: () => void;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  useEffect(() => {
    const dialog = ref.current!;
    const previous = document.activeElement as HTMLElement | null;
    if (!dialog.open) dialog.showModal();
    return () => { if (dialog.open) dialog.close(); if (previous?.isConnected) previous.focus(); };
  }, []);
  return <dialog ref={ref} aria-labelledby={titleId} onCancel={(event) => { event.preventDefault(); onClose(); }}
    className="m-auto max-h-[calc(100dvh-32px)] w-[min(1100px,calc(100vw-32px))] max-w-none overflow-y-auto rounded-md border border-outline-strong bg-surface-container-low p-4 text-on-surface backdrop:bg-inverse-surface/40 sm:p-6">
    <div className="mb-5 flex flex-wrap items-center justify-between gap-3"><h2 id={titleId} className="text-xl font-bold">Lịch sử chuyển quyền sở hữu</h2>
      <div className="flex items-center gap-3"><Button variant="secondary" disabled={query.isFetching || busy} onClick={() => void query.refetch()}><RefreshCw size={16} aria-hidden="true" />Tải lại</Button>
        <button type="button" aria-label="Đóng lịch sử chuyển quyền" onClick={onClose} autoFocus className="grid size-11 place-items-center rounded-md hover:bg-surface"><X size={20} aria-hidden="true" /></button>
      </div>
    </div>
    {query.isError ? <CompanyQueryError error={query.error} onRetry={() => void query.refetch()} />
      : <Table caption="Lịch sử chuyển quyền sở hữu công ty" dataSource={query.data ?? []} loading={query.isPending} rowKey={(item) => item.id} emptyText="Chưa có lịch sử chuyển quyền sở hữu." columns={[
        { key: 'from', title: 'Người chuyển', className: 'min-w-36 max-w-60 break-words', render: (item) => item.fromUserName },
        { key: 'to', title: 'Người nhận', className: 'min-w-36 max-w-60 break-words', render: (item) => item.toUserName },
        { key: 'status', title: 'Trạng thái', className: 'whitespace-nowrap', render: (item) => { const status = statuses[query.statusOf(item)]; return <Badge variant={status.variant}>{status.label}</Badge>; } },
        { key: 'created', title: 'Gửi lúc', className: 'min-w-36', render: (item) => formatDateTime(item.createdAt) },
        { key: 'expires', title: 'Hết hạn', className: 'min-w-36', render: (item) => formatDateTime(item.expiresAt) },
        { key: 'resolved', title: 'Xử lý lúc', className: 'min-w-36', render: (item) => item.resolvedAt ? formatDateTime(item.resolvedAt) : '—' },
      ]} />}
  </dialog>;
}
