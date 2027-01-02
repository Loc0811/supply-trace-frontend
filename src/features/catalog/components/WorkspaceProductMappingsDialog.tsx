import { useEffect, useId, useRef, useState } from 'react';
import { Unlink, X } from 'lucide-react';
import { parseApiError } from '@core/api/problem';
import { Button, ConfirmModal, FormField, IconButton, Table, type TableColumn } from '@shared/components';
import { controlClassName } from '@shared/components/formStyles';
import { formatDateTime } from '@shared/utils/format';
import { useChangeMapping, useProductMappings } from '../api/mappings.api';
import type { MappingScope, ProductMapping, WorkspaceProduct } from '../types';

export function WorkspaceProductMappingsDialog({ scope, product, canReview, onClose }: {
  scope: MappingScope;
  product: WorkspaceProduct;
  canReview: boolean;
  onClose: () => void;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  const noteId = useId();
  const [page, setPage] = useState(0);
  const [disabling, setDisabling] = useState<ProductMapping | null>(null);
  const [note, setNote] = useState('');
  const query = useProductMappings(scope, page, { status: 'APPROVED', workspaceProductId: product.id });
  const change = useChangeMapping(scope);
  const forbidden = query.isError && parseApiError(query.error).status === 403;

  useEffect(() => {
    const dialog = ref.current!;
    const previous = document.activeElement as HTMLElement | null;
    if (!dialog.open) dialog.showModal();
    return () => {
      if (dialog.open) dialog.close();
      if (previous?.isConnected) previous.focus();
    };
  }, []);

  const columns: TableColumn<ProductMapping>[] = [
    {
      key: 'supplier',
      title: 'Nhà cung cấp',
      className: 'min-w-44 font-semibold wrap-anywhere',
      render: (item) => item.supplierCompanyName,
    },
    {
      key: 'source',
      title: 'Sản phẩm nguồn',
      className: 'min-w-48 wrap-anywhere',
      render: (item) => (
        <div>
          <p className="font-semibold">{item.supplierProductCode} • {item.supplierProductName}</p>
          {item.supplierProductStatus === 'INACTIVE' && (
            <p className="mt-1 text-xs text-error">Ngừng hoạt động</p>
          )}
        </div>
      ),
    },
    {
      key: 'approvedAt',
      title: 'Ngày duyệt',
      className: 'whitespace-nowrap',
      render: (item) => item.approvedAt ? formatDateTime(item.approvedAt) : '—',
    },
    ...(canReview ? [{
      key: 'actions',
      title: 'Thao tác',
      className: 'whitespace-nowrap',
      render: (item: ProductMapping) => (
        <IconButton
          label="Gỡ liên kết"
          variant="danger"
          disabled={change.isPending}
          onClick={() => { setNote(''); setDisabling(item); }}
        >
          <Unlink aria-hidden="true" />
        </IconButton>
      ),
    }] : []),
  ];

  return (
    <>
      <dialog
        ref={ref}
        aria-labelledby={titleId}
        onCancel={(event) => { event.preventDefault(); if (!change.isPending && !disabling) onClose(); }}
        className="relative m-auto max-h-[calc(100dvh-32px)] w-[min(820px,calc(100vw-32px))] max-w-none overflow-y-auto rounded-md border border-outline-strong bg-surface-container-low p-6 text-on-surface backdrop:bg-inverse-surface/40 sm:p-8"
      >
        <button
          type="button"
          aria-label="Đóng danh sách liên kết"
          disabled={change.isPending}
          onClick={onClose}
          autoFocus
          className="absolute right-4 top-4 grid size-11 place-items-center rounded-md hover:bg-surface"
        >
          <X size={20} aria-hidden="true" />
        </button>
        <header className="pe-12">
          <h2 id={titleId} className="text-2xl font-bold">Sản phẩm đã liên kết</h2>
          <p className="mt-2 text-sm text-on-surface-variant wrap-anywhere">{product.code} • {product.name}</p>
        </header>
        <div className="mt-6">
          <Table
            caption="Sản phẩm nhà cung cấp đang liên kết"
            columns={columns}
            dataSource={query.data?.content ?? []}
            rowKey={(item) => item.id}
            loading={query.isPending}
            error={query.isError ? (forbidden ? 'Bạn không có quyền xem mục này.' : 'Chưa tải được danh sách liên kết.') : undefined}
            onRetry={forbidden ? undefined : () => void query.refetch()}
            emptyText="Sản phẩm này chưa liên kết với sản phẩm nào của nhà cung cấp."
            pagination={{ page, totalPages: query.data?.totalPages ?? 0, onPageChange: setPage }}
          />
        </div>
        <footer className="mt-6 flex justify-end border-t border-outline-variant pt-5">
          <Button variant="secondary" disabled={change.isPending} onClick={onClose}>Đóng</Button>
        </footer>
      </dialog>
      <ConfirmModal
        isOpen={Boolean(disabling)}
        title="Gỡ liên kết sản phẩm?"
        description={disabling
          ? `Ngừng liên kết ${disabling.supplierProductCode} • ${disabling.supplierProductName} của ${disabling.supplierCompanyName} với ${product.code} • ${product.name}. Sau khi gỡ, nhà cung cấp có thể gửi đề xuất liên kết mới.`
          : ''}
        confirmLabel="Gỡ liên kết"
        variant="danger"
        isPending={change.isPending}
        onClose={() => { if (!change.isPending) setDisabling(null); }}
        onConfirm={() => {
          if (!disabling || change.isPending) return;
          change.mutate({ id: disabling.id, decision: 'disable', note: note.trim() || undefined }, {
            onSuccess: () => {
              setDisabling(null);
              setNote('');
            },
          });
        }}
      >
        <FormField id={noteId} label="Ghi chú (không bắt buộc)">
          <textarea
            id={noteId}
            rows={2}
            maxLength={2000}
            value={note}
            disabled={change.isPending}
            className={controlClassName}
            placeholder="Nhập lý do gỡ liên kết"
            onChange={(event) => setNote(event.target.value)}
          />
        </FormField>
      </ConfirmModal>
    </>
  );
}
