import { parseApiError } from '@core/api/problem';
import { useUiStore } from '@core/ui/ui.store';
import { LoadingSpinner, Table, type TableColumn } from '@shared/components';
import { IconButton } from '@shared/components/IconButton';
import { Eye } from 'lucide-react';
import { useEffect } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { useProductMappings } from '../api/mappings.api';
import type { MappingScope, ProductMapping } from '../types';
import { mappingStatus, ProductMappingReview } from './ProductMappingReview';

interface Props extends MappingScope {
  workspaceName: string;
  hasSupply: boolean;
  canReview: boolean;
}

const pageParams = (page: number): Record<string, string> => page > 0 ? { page: String(page) } : {};

export function ProductMappingList({ workspaceName, hasSupply, canReview, ...scope }: Props) {
  const [params, setParams] = useSearchParams();
  const requestedPage = Number(params.get('page'));
  const page = Number.isSafeInteger(requestedPage) && requestedPage > 0 ? requestedPage : 0;
  const selectedId = params.get('mapping');
  const query = useProductMappings(scope, page, { status: 'PENDING' });
  const rows = query.data?.content ?? [];
  const selected = rows.find((row) => row.id === selectedId);
  const forbidden = query.isError && parseApiError(query.error).status === 403;
  const back = () => setParams(pageParams(page), { replace: true });

  useEffect(() => {
    if (query.data && page > 0 && page >= query.data.totalPages) {
      setParams(pageParams(Math.max(0, query.data.totalPages - 1)), { replace: true });
    }
  }, [page, query.data, setParams]);

  useEffect(() => {
    if (query.error) useUiStore.getState().toastError(forbidden ? 'Bạn không có quyền xem liên kết sản phẩm.' : 'Không tải được danh sách liên kết.');
  }, [query.error, forbidden]);

  if (selectedId && query.isPending) return <LoadingSpinner label="Đang tải liên kết..." />;
  if (selected && query.isSuccess) {
    return <ProductMappingReview key={selected.id} {...scope} workspaceName={workspaceName}
      mapping={selected} canReview={canReview} onBack={back} />;
  }

  const columns: TableColumn<ProductMapping>[] = [
    { key: 'supplier', title: 'Nhà cung cấp', className: 'w-[20%] min-w-36 font-bold wrap-anywhere',
      render: (item) => item.supplierCompanyName },
    { key: 'source', title: 'Sản phẩm tại nguồn', className: 'min-w-48 wrap-anywhere',
      render: (item) => `${item.supplierProductCode} • ${item.supplierProductName}` },
    { key: 'target', title: 'Sản phẩm bên mua', className: 'min-w-44 wrap-anywhere',
      render: (item) => item.workspaceProductId
        ? `${item.workspaceProductCode} • ${item.workspaceProductName}` : 'Chờ chọn khi duyệt' },
    { key: 'status', title: 'Trạng thái', className: 'w-[17%] whitespace-nowrap',
      render: (item) => item.status === 'PENDING'
        ? <span className="rounded-md bg-primary-container px-3 py-1.5 text-[13px] font-bold text-link">{mappingStatus[item.status]}</span>
        : mappingStatus[item.status] },
    { key: 'actions', title: 'Thao tác', className: "whitespace-nowrap",
      render: (item) => <IconButton label={canReview && item.status === 'PENDING' ? 'Xem và duyệt'
          : canReview && item.status === 'APPROVED' ? 'Ngừng liên kết' : 'Chi tiết'} variant={'neutral'} to={{ search: new URLSearchParams({ ...pageParams(page), mapping: item.id }).toString() }}><Eye aria-hidden="true" /></IconButton> },
  ];

  return <>
    <header className="mb-8">
      <h1 className="text-3xl font-bold">Liên kết sản phẩm</h1>
      <p className="mt-3 text-[15px] wrap-anywhere text-on-surface-variant">{workspaceName} / Đối chiếu danh mục công ty với sản phẩm trong không gian.</p>
    </header>
    {selectedId && query.isSuccess && <p role="status" className="mb-4 text-sm text-on-surface-variant">Liên kết không còn trong trang này.</p>}
    <section className="overflow-hidden rounded-md border border-outline-variant bg-white pb-6">
      <div className="flex flex-wrap items-center justify-between gap-3 p-4 sm:p-6">
        <h2 className="text-[19px] font-bold">Danh sách liên kết</h2>
        {hasSupply && <Link to="/home/supplier/products" className="text-sm font-semibold text-link hover:underline">
          Gửi liên kết từ Sản phẩm cung cấp
        </Link>}
      </div>
      <Table caption="Danh sách liên kết" columns={columns} dataSource={rows} rowKey={(item) => item.id}
        className="relative [&>div:first-child]:rounded-none [&>div:first-child]:border-x-0 [&>div:first-child]:border-t-0 [&_thead]:bg-surface-container [&_th]:text-[13px] [&_td]:h-[67px] [&>div:last-child]:flex-wrap"
        loading={query.isPending} emptyText="Chưa có đề xuất liên kết nào đang chờ duyệt."
        error={query.isError ? forbidden ? 'Bạn không có quyền xem mục này.' : 'Chưa tải được danh sách liên kết.' : undefined}
        onRetry={forbidden ? undefined : () => void query.refetch()}
        pagination={{ page, totalPages: query.data?.totalPages ?? 0, onPageChange: (next) => setParams(pageParams(next)) }} />
    </section>
  </>;
}
