import { useEffect, useId, useRef, useState } from 'react';
import { parseApiError } from '@core/api/problem';
import { useUiStore } from '@core/ui/ui.store';
import { Badge, Button, LoadingSpinner } from '@shared/components';
import { maxProposalWorkspaces, useMappingWorkspaces, useProposeMappings } from '../api/mappings.api';
import type { SupplierProduct } from '../types';

interface Props {
  product: SupplierProduct;
  onClose: () => void;
}

export function SupplierMappingProposalDialog({ product, onClose }: Props) {
  const dialog = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  const query = useMappingWorkspaces(product.companyId, product.id);
  const send = useProposeMappings(product.companyId);
  const [selected, setSelected] = useState<string[]>([]);
  const workspaces = query.data ?? [];
  const available = workspaces.filter((item) => item.canRequest && !item.hasPendingProposal && item.approvedCount === 0).map((item) => item.workspaceId);
  const workspaceIds = available.filter((id) => selected.includes(id));
  const full = workspaceIds.length >= maxProposalWorkspaces;
  const allSelected = full || (available.length > 0 && workspaceIds.length === available.length);
  const forbidden = query.isError && parseApiError(query.error).status === 403;
  const disabled = !query.isSuccess || query.isFetching || send.isPending;
  const invalid = send.isError && parseApiError(send.error).status === 400;

  useEffect(() => {
    const element = dialog.current!;
    const previous = document.activeElement;
    if (!element.open) element.showModal();
    return () => {
      if (element.open) element.close();
      if (previous instanceof HTMLElement && previous.isConnected) previous.focus({ preventScroll: true });
    };
  }, []);

  useEffect(() => {
    if (query.error) useUiStore.getState().toastError(forbidden
      ? 'Bạn không có quyền xem danh sách không gian.' : 'Không tải được danh sách không gian.');
  }, [query.error, forbidden]);

  function select(ids: string[]) {
    if (send.isError) send.reset();
    setSelected(ids);
  }

  function submit() {
    if (disabled || !workspaceIds.length || workspaceIds.length > maxProposalWorkspaces) return;
    send.mutate({ productId: product.id, workspaceIds }, { onSuccess: onClose });
  }

  return <dialog ref={dialog} aria-labelledby={titleId}
    onCancel={(event) => { event.preventDefault(); if (!send.isPending) onClose(); }}
    className="m-auto max-h-[calc(100dvh-2rem)] w-[min(684px,calc(100%-2rem))] max-w-none overflow-y-auto rounded-md border border-outline-variant bg-white text-on-surface backdrop:bg-on-surface/45">
    <header className="border-b border-outline-variant p-5 sm:px-8 sm:py-7">
      <h2 id={titleId} className="text-2xl font-bold">Gửi liên kết sản phẩm</h2>
      <p className="mt-3 text-sm wrap-anywhere text-on-surface-variant">{product.code} • {product.name}</p>
    </header>
    <div className="px-5 py-4 sm:px-8">
      {query.isPending ? <LoadingSpinner label="Đang tải không gian..." />
        : query.isError ? forbidden ? <p className="text-sm text-on-surface-variant">Bạn không có quyền xem mục này.</p>
          : <Button variant="secondary" onClick={() => void query.refetch()}>Tải lại danh sách</Button>
        : !workspaces.length ? <p className="text-sm text-on-surface-variant">Công ty chưa tham gia không gian nào.</p>
        : <>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="font-bold">Chọn không gian</h3>
            <button type="button" className="min-h-11 text-sm font-semibold text-link enabled:hover:underline disabled:opacity-50"
              disabled={disabled || !available.length} onClick={() => select(allSelected ? [] : [...new Set([...workspaceIds, ...available])].slice(0, maxProposalWorkspaces))}>
              {allSelected ? 'Bỏ chọn tất cả'
                : available.length > maxProposalWorkspaces ? `Chọn đủ ${maxProposalWorkspaces} không gian` : 'Chọn tất cả'}
            </button>
          </div>
          {available.length > maxProposalWorkspaces && <p className="mb-2 text-sm text-on-surface-variant">
            Mỗi lần gửi tối đa {maxProposalWorkspaces} lời mời.
          </p>}
          <div className="max-h-[45dvh] divide-y divide-outline-variant overflow-y-auto">
            {workspaces.map((item) => {
              const checked = workspaceIds.includes(item.workspaceId);
              const locked = disabled || !item.canRequest || item.hasPendingProposal || item.approvedCount > 0 || (full && !checked);
              return <label key={item.workspaceId} className={`flex items-center gap-3 py-4 pr-2 ${locked ? 'cursor-not-allowed' : 'cursor-pointer hover:bg-surface'}`}>
                <input type="checkbox" checked={checked} disabled={locked} className="size-5 shrink-0 accent-primary"
                  onChange={() => select(checked ? workspaceIds.filter((id) => id !== item.workspaceId) : [...workspaceIds, item.workspaceId])} />
                <span className="flex min-w-0 flex-1 flex-wrap items-center gap-2 text-sm">
                  <span className="min-w-0 flex-1 basis-48 wrap-anywhere">
                    <strong className="block">{item.workspaceName}</strong>
                    <span className="mt-1 block text-on-surface-variant">{item.ownerCompanyName}</span>
                  </span>
                  {item.hasPendingProposal && <Badge variant="warning">Đang chờ duyệt</Badge>}
                  {!item.canRequest && <Badge>Chưa có quyền đề xuất</Badge>}
                  {item.approvedCount > 0 && <Badge variant="success">Đã liên kết</Badge>}
                </span>
              </label>;
            })}
          </div>
          {invalid && <p role="alert" className="mt-2 text-sm text-error">Danh sách không gian không hợp lệ. Vui lòng chọn lại.</p>}
        </>}
    </div>
    <footer className="flex flex-wrap justify-between gap-3 border-t border-outline-variant p-5 sm:px-8 sm:py-6">
      <Button variant="secondary" className="min-h-11 sm:w-36" disabled={send.isPending} onClick={onClose}>Hủy</Button>
      <Button className="min-h-11 sm:w-59" loading={send.isPending} loadingText="Đang gửi..." onClick={submit}
        disabled={disabled || !workspaceIds.length}>Gửi lời mời ({workspaceIds.length})</Button>
    </footer>
  </dialog>;
}
