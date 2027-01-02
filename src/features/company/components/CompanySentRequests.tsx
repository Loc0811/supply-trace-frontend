import { useEffect, useId, useRef } from 'react';
import { X } from 'lucide-react';
import { Badge } from '@shared/components/Badge';
import { Button } from '@shared/components/Button';
import { Table, type TableColumn } from '@shared/components/Table';
import { formatDateTime } from '@shared/utils/format';
import type { useMyCompanyJoinRequests } from '../api/company.api';
import type { CompanyJoinRequestItem } from '../types';
import { CompanyQueryError } from './CompanyQueryError';

const statuses = {
  PENDING: { label: 'Chờ duyệt', tone: 'warning' },
  APPROVED: { label: 'Đã duyệt', tone: 'success' },
  REJECTED: { label: 'Từ chối', tone: 'danger' },
  CANCELLED: { label: 'Đã hủy', tone: 'neutral' },
} as const;

export function CompanySentRequests({ query, page, refreshing, onPageChange, onRefresh, onClose }: {
  query: ReturnType<typeof useMyCompanyJoinRequests>; page: number; refreshing: boolean;
  onPageChange: (page: number) => void; onRefresh: () => void; onClose: () => void;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  useEffect(() => {
    const dialog = ref.current!;
    const previous = document.activeElement as HTMLElement | null;
    if (!dialog.open) dialog.showModal();
    return () => { if (dialog.open) dialog.close(); if (previous?.isConnected) previous.focus(); };
  }, []);
  const columns: TableColumn<CompanyJoinRequestItem>[] = [
    { key: 'company', title: 'Công ty', className: 'min-w-48 max-w-72', render: (item) => <div><p className="break-words font-semibold">{item.companyName}</p>{item.taxCode && <p className="mt-1 break-words text-xs text-on-surface-variant">MST: {item.taxCode}</p>}</div> },
    { key: 'message', title: 'Lời nhắn', className: 'min-w-48 max-w-sm', render: (item) => <p className="whitespace-pre-wrap break-words">{item.message || '—'}</p> },
    { key: 'status', title: 'Trạng thái', className: 'whitespace-nowrap', render: (item) => <Badge variant={statuses[item.status].tone}>{statuses[item.status].label}</Badge> },
    { key: 'created', title: 'Ngày gửi', className: 'whitespace-nowrap', render: (item) => formatDateTime(item.createdAt) },
    { key: 'reviewed', title: 'Ngày xét duyệt', className: 'whitespace-nowrap', render: (item) => formatDateTime(item.reviewedAt) },
  ];
  return <dialog ref={ref} id="company-sent-requests-dialog" aria-labelledby={titleId} onCancel={(event) => { event.preventDefault(); onClose(); }}
    className="m-auto max-h-[calc(100dvh-32px)] w-[min(1100px,calc(100vw-32px))] max-w-none overflow-y-auto rounded-md border border-outline-strong bg-surface-container-low p-4 text-on-surface backdrop:bg-inverse-surface/40 sm:p-6">
    <div className="mb-5 flex flex-wrap items-center justify-between gap-3"><h2 id={titleId} className="text-xl font-bold">Yêu cầu đã gửi</h2>
      <div className="flex max-w-full flex-wrap items-center gap-3">
        <Button variant="secondary" loading={refreshing} disabled={query.isFetching} onClick={onRefresh}>Kiểm tra lại trạng thái</Button>
        <button type="button" aria-label="Đóng yêu cầu đã gửi" onClick={onClose} autoFocus className="grid size-11 place-items-center rounded-md hover:bg-surface"><X size={20} aria-hidden="true" /></button>
      </div>
    </div>
    {query.isError ? <CompanyQueryError error={query.error} onRetry={onRefresh} />
      : <Table caption="Yêu cầu gia nhập công ty đã gửi" columns={columns} dataSource={query.data?.content ?? []} rowKey={(item) => item.id} loading={query.isPending}
        emptyText="Bạn chưa gửi yêu cầu gia nhập công ty nào." pagination={{ page, totalPages: query.data?.totalPages ?? 0, onPageChange }} />}
  </dialog>;
}
