import { parseApiError } from '@core/api/problem';
import { useUiStore } from '@core/ui/ui.store';
import { Button, Input, MediaThumbnail, Pagination, Select, Table, type TableColumn } from '@shared/components';
import { IconButton } from '@shared/components/IconButton';
import { useDebouncedValue } from '@shared/hooks/useDebouncedValue';
import { useServerPagination } from '@shared/hooks/useServerPagination';
import { listQueryError } from '@shared/utils/listQuery';
import { Eye, Pencil, Plus } from 'lucide-react';
import { useEffect, useState, type ReactNode } from 'react';
import { productPageSize, useProductPage, type ProductResource } from '../api/products.api';
import type { Product } from '../types';

export const statusOptions = [
  { value: 'ACTIVE', label: 'Hoạt động' },
  { value: 'INACTIVE', label: 'Ngừng hoạt động' },
];

export interface ProductDialogProps<T extends Product> {
  product?: T;
  readOnly: boolean;
  onClose: () => void;
  onSaved: () => void;
}

interface Props<T extends Product> {
  title: string;
  subtitle: string;
  resource: ProductResource<T>;
  extraColumn: TableColumn<T>;
  canManage: boolean;
  renderRowActions?: (item: T) => ReactNode;
  children: (dialog: ProductDialogProps<T>) => ReactNode;
}

export function ProductCatalog<T extends Product>({ title, subtitle, resource, extraColumn, canManage, renderRowActions, children }: Props<T>) {
  const [dialog, setDialog] = useState<{ product?: T; readOnly: boolean } | null>(null);
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState('');
  const q = useDebouncedValue(search.trim());
  const [page, setPage] = useServerPagination({ q, status });
  const filtering = Boolean(q || status);
  const query = useProductPage(resource, { q, status: status || undefined, page });
  const items = query.data?.content ?? [], rows = items;
  const total = query.data?.totalElements ?? 0, totalPages = query.data?.totalPages ?? 0;
  const start = page * productPageSize;
  const forbidden = query.isError && parseApiError(query.error).status === 403;

  useEffect(() => {
    if (query.isSuccess && page >= totalPages && page > 0) setPage(Math.max(0, totalPages - 1));
  }, [page, totalPages, query.isSuccess]);
  useEffect(() => {
    if (query.error) useUiStore.getState().toastError(listQueryError(query.error) ?? (forbidden ? 'Bạn không có quyền xem danh mục này.' : 'Không tải được danh sách sản phẩm.'));
  }, [query.error, forbidden]);

  const columns: TableColumn<T>[] = [
    { key: 'image', title: 'Ảnh', className: 'w-20', render: (item) => <MediaThumbnail src={item.imageUrl} alt={item.name} fallbackIcon="product" /> },
    { key: 'code', title: 'Mã', className: 'w-[13%] min-w-28', render: (item) => <strong className="wrap-anywhere">{item.code}</strong> },
    { key: 'name', title: 'Tên sản phẩm', className: 'min-w-40', render: (item) => <span className="wrap-anywhere">{item.name}</span> },
    extraColumn,
    { key: 'status', title: 'Trạng thái', className: 'w-40 whitespace-nowrap', render: (item) =>
      <span className={`inline-flex rounded-md px-3 py-1 text-[13px] font-semibold ${item.status === 'ACTIVE' ? 'bg-primary-container text-link' : 'bg-surface-container-high text-on-surface-variant'}`}>
        {item.status === 'ACTIVE' ? 'Hoạt động' : 'Ngừng hoạt động'}
      </span> },
    { key: 'actions', title: 'Thao tác', className: 'whitespace-nowrap', render: (item) =>
      <div className="flex items-center gap-1.5 whitespace-nowrap font-semibold text-link">
        <IconButton label={"Xem chi tiết"} variant={'neutral'} type="button" onClick={() => setDialog({ product: item, readOnly: true })}><Eye aria-hidden="true" /></IconButton>
        {canManage && <IconButton label={"Chỉnh sửa"} variant={'neutral'} type="button" onClick={() => setDialog({ product: item, readOnly: false })}><Pencil aria-hidden="true" /></IconButton>}
        {renderRowActions?.(item)}
      </div> },
  ];

  return <>
    <header className="mb-8 flex flex-wrap items-center justify-between gap-4"><div className="min-w-0">
      <h1 className="text-3xl font-bold">{title}</h1>
      <p className="mt-3 text-[15px] wrap-anywhere text-on-surface-variant">{subtitle}</p>
      </div>{canManage && <Button disabled={!query.isSuccess} className="min-h-11" onClick={() => setDialog({ readOnly: false })}>
          <Plus size={16} aria-hidden="true" />Thêm sản phẩm
        </Button>}
    </header>
    <section className="flex flex-col overflow-hidden rounded-md border border-outline-variant bg-surface-container-low lg:min-h-[min(699px,calc(100dvh-240px))]">
      <div className="grid items-end gap-5 p-4 sm:p-6 md:grid-cols-[2fr_1fr]">
        <Input label="Tìm sản phẩm" type="search" maxLength={100} placeholder="Nhập mã hoặc tên sản phẩm" value={search}
          onChange={(event) => { setSearch(event.target.value); }} />
        <Select label="Trạng thái" placeholder="" value={status} options={[{ value: '', label: 'Tất cả trạng thái' }, ...statusOptions]}
          onChange={(event) => { setStatus(event.target.value); setPage(0); }} />
        
      </div>
      <Table caption={title} dataSource={rows} columns={columns} rowKey={(item) => item.id} loading={query.isPending}
        className="relative [&>div]:rounded-none [&>div]:border-x-0 [&>div]:border-t-0 [&_thead]:bg-surface-container [&_th]:text-[13px] [&_td]:h-[84px]"
        error={query.isError ? forbidden ? 'Bạn không có quyền xem mục này.' : 'Chưa tải được danh sách sản phẩm.' : undefined}
        onRetry={forbidden ? undefined : () => void query.refetch()}
        emptyText={filtering ? 'Không tìm thấy sản phẩm phù hợp.' : 'Danh mục chưa có sản phẩm.'} />
      {query.isSuccess && <footer className="mt-auto flex flex-wrap items-center justify-between gap-3 px-4 py-6 sm:px-6 [&>div]:mt-0 [&>div]:flex-wrap">
        <p role="status" className="text-sm text-on-surface-variant">{total ? `Hiển thị ${start + 1}–${start + rows.length} trong ${total} sản phẩm` : '0 sản phẩm'}</p>
        <Pagination page={page} totalPages={totalPages} onPageChange={setPage} />
      </footer>}
    </section>
    {dialog && children({ ...dialog, readOnly: dialog.readOnly || !canManage, onClose: () => setDialog(null),
      onSaved: () => { setDialog(null); if (!dialog.product) { setPage(0); setSearch(''); setStatus(''); } } })}
  </>;
}
