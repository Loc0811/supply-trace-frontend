import { useEffect, useRef, useState } from 'react';
import { X } from 'lucide-react';
import { useQueryClient } from '@tanstack/react-query';
import { getSessionVersion } from '@core/api/tokens';
import { useAuthStore } from '@core/auth/auth.store';
import { useUiStore } from '@core/ui/ui.store';
import { Badge } from '@shared/components/Badge';
import { Button } from '@shared/components/Button';
import { Table, type TableColumn } from '@shared/components/Table';
import { formatDateTime } from '@shared/utils/format';
import { useWorkspaceAccessSync } from '../api/useWorkspaceAccessSync';
import { workspaceError } from '../api/workspace.errors';
import { useMyWorkspaceRequests, workspaceKeys } from '../api/workspace.queries';
import type { WorkspaceJoinRequest } from '../types';
import { WorkspaceQueryError } from './WorkspaceQueryError';

const statuses = {
  PENDING: { label: 'Chờ duyệt', tone: 'warning' },
  APPROVED: { label: 'Đã duyệt', tone: 'success' },
  REJECTED: { label: 'Đã từ chối', tone: 'danger' },
} as const;

export function WorkspaceSentRequests({ companyId, page, onPageChange, onClose }: {
  companyId: string; page: number; onPageChange: (page: number) => void; onClose: () => void;
}) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const query = useMyWorkspaceRequests(companyId, page);
  const queryClient = useQueryClient();
  const syncAccess = useWorkspaceAccessSync(companyId);
  const [refreshing, setRefreshing] = useState(false);
  useEffect(() => {
    const dialog = dialogRef.current!;
    const previous = document.activeElement as HTMLElement | null;
    if (!dialog.open) dialog.showModal();
    return () => { if (dialog.open) dialog.close(); if (previous?.isConnected) previous.focus(); };
  }, []);
  useEffect(() => {
    if (query.data && page > Math.max(0, query.data.totalPages - 1)) onPageChange(Math.max(0, query.data.totalPages - 1));
  }, [query.data, page, onPageChange]);
  const refresh = async () => {
    if (refreshing) return;
    setRefreshing(true);
    const version = getSessionVersion();
    try {
      await Promise.all([
        query.refetch({ throwOnError: true }), syncAccess(),
        queryClient.invalidateQueries({ queryKey: workspaceKeys.discover(companyId) }, { throwOnError: true, cancelRefetch: false }),
      ]);
    } catch (error) {
      if (dialogRef.current?.open && version === getSessionVersion() && useAuthStore.getState().actor?.company?.companyId === companyId) useUiStore.getState().toastError(workspaceError(error));
    } finally { if (dialogRef.current?.open) setRefreshing(false); }
  };
  const columns: TableColumn<WorkspaceJoinRequest>[] = [
    { key: 'workspace', title: 'Không gian', className: 'min-w-52', render: (request) => <div><p className="break-words font-semibold">{request.workspace_name}</p><p className="mt-1 break-words text-xs text-on-surface-variant">{request.owner_company_name}</p></div> },
    { key: 'message', title: 'Lời nhắn', className: 'min-w-48', render: (request) => <p className="max-w-sm whitespace-pre-wrap break-words">{request.message || '—'}</p> },
    { key: 'status', title: 'Trạng thái', className: 'whitespace-nowrap', render: (request) => <Badge variant={statuses[request.status]?.tone ?? 'neutral'}>{statuses[request.status]?.label ?? 'Chưa xác định'}</Badge> },
    { key: 'created', title: 'Ngày gửi', className: 'whitespace-nowrap', render: (request) => formatDateTime(request.created_at) },
    { key: 'reviewed', title: 'Ngày xét duyệt', className: 'whitespace-nowrap', render: (request) => formatDateTime(request.reviewed_at) },
  ];
  return <dialog ref={dialogRef} id="workspace-sent-requests-dialog" aria-labelledby="workspace-sent-heading" onCancel={(event) => { event.preventDefault(); onClose(); }}
    className="m-auto max-h-[calc(100dvh-32px)] w-[min(1100px,calc(100vw-32px))] max-w-none overflow-y-auto rounded-md border border-outline-strong bg-surface-container-low p-4 text-on-surface backdrop:bg-inverse-surface/40 sm:p-6">
    <div className="mb-5 flex flex-wrap items-center justify-between gap-3"><h2 id="workspace-sent-heading" className="text-xl font-bold">Yêu cầu đã gửi</h2>
      <div className="flex items-center gap-3">
        {!query.isError && <Button variant="secondary" loading={refreshing} disabled={query.isFetching} onClick={() => void refresh()}>Tải lại</Button>}
        <button type="button" aria-label="Đóng yêu cầu đã gửi" onClick={onClose} autoFocus className="grid size-11 place-items-center rounded-md hover:bg-surface"><X size={20} aria-hidden="true" /></button>
      </div>
    </div>
    {query.isError ? <WorkspaceQueryError error={query.error} onRetry={() => void refresh()} />
      : <Table caption="Yêu cầu tham gia không gian của công ty" columns={columns} rowKey={(request) => request.id} dataSource={query.data?.content ?? []} loading={query.isPending}
        emptyText="Công ty chưa gửi yêu cầu tham gia không gian nào."
        pagination={{ page, totalPages: query.data?.totalPages ?? 0, onPageChange }} />}
  </dialog>;
}
