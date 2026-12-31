import { useEffect, useMemo, useState } from 'react';
import { ArrowDown, ArrowUp, ArrowUpDown, CalendarDays, ChevronDown, ChevronRight, Plus, Search, SlidersHorizontal } from 'lucide-react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import { useAuthStore } from '@core/auth/auth.store';
import { useUiStore } from '@core/ui/ui.store';
import { useWorkspaceList } from '@features/workspaces';
import { Button, Input, LoadingSpinner, Pagination, Select, Table, type TableColumn } from '@shared/components';
import { formatQuantity } from '@shared/utils/format';
import { normalizeSearchText } from '@shared/utils/search';
import { useOrderError, useOrderProduct, useSupplyOrders } from '../api/orders.api';
import { OrderDetails, OrderStatus } from '../components/OrderDetails';
import { SupplyOrderForm } from '../components/SupplyOrderForm';
import { orderStatuses, selectionMethods, shippingOptions, type OrderScope, type SupplyOrder } from '../types';

const pageSize = 7;
const statusTabs = Object.entries({ '': 'Tất cả', ...orderStatuses });
const dateKey = new Intl.DateTimeFormat('sv-SE');
const deliveryDate = new Intl.DateTimeFormat('vi-VN', { day: '2-digit', month: '2-digit', year: 'numeric' });
const filterButton = 'min-h-11 rounded-md! border border-outline-strong bg-white! enabled:hover:bg-surface! aria-expanded:bg-primary-container!';
const options = (all: string, values: Record<string, string>) => [
  { value: '', label: all },
  ...Object.entries(values).map(([value, label]) => ({ value, label })),
];

export function SupplyOrdersPage() {
  const { workspaceId } = useParams();
  const companyId = useAuthStore((state) => state.actor?.company?.companyId);
  const hasDistribution = useAuthStore((state) => !!state.actor?.bundles.includes('DISTRIBUTION'));
  const workspaces = useWorkspaceList(hasDistribution && companyId ? companyId : '');
  const canManage = hasDistribution && workspaces.isSuccess && workspaces.data.some((item) =>
    item.id === workspaceId && item.ownerCompanyId === companyId);
  const [params, setParams] = useSearchParams();
  const orderId = params.get('order');
  const createRequested = hasDistribution && params.has('create') && !orderId;
  const creating = canManage && createRequested;

  useEffect(() => {
    if (workspaces.error) useUiStore.getState().toastError('Không tải được thông tin không gian.');
  }, [workspaces.error]);

  useEffect(() => {
    document.getElementById('main-content')?.scrollTo({ top: 0 });
  }, [workspaceId, orderId, creating]);

  if (!companyId || !workspaceId) return null;
  const scope = { companyId, workspaceId };
  const key = `${companyId}:${workspaceId}`;
  function finish(id?: string) {
    const next = new URLSearchParams(params);
    next.delete('create');
    if (id) next.set('order', id);
    else next.delete('order');
    setParams(next, { replace: true });
  }
  if (createRequested && workspaces.isPending) {
    return <LoadingSpinner label="Đang tải thông tin không gian..." />;
  }
  if (creating) return <SupplyOrderForm key={key} scope={scope} onClose={() => finish()} onSaved={finish} />;
  return <>
    {workspaces.isError && <Button className="mb-4" variant="secondary" onClick={() => void workspaces.refetch()}>
      Tải lại thông tin không gian
    </Button>}
    {orderId
      ? <OrderDetails key={`${key}:${orderId}`} scope={scope} orderId={orderId} canManage={canManage} onBack={() => finish()} />
      : <OrderList key={key} scope={scope} canManage={canManage} />}
  </>;
}

function OrderList({ scope, canManage }: { scope: OrderScope; canManage: boolean }) {
  const [urlParams, setUrlParams] = useSearchParams();
  // Keep controlled fields synchronous while React Router transitions to the new URL.
  const [params, setParams] = useState(urlParams);
  useEffect(() => {
    setParams((current) => current.toString() === urlParams.toString() ? current : urlParams);
  }, [urlParams]);

  const search = params.get('q') ?? '';
  const status = params.get('status') ?? '';
  const method = params.get('method') ?? '';
  const shipping = params.get('shipping') ?? '';
  const deadline = params.get('deadline') ?? '';
  const sort = params.get('sort');
  const [filtersOpen, setFiltersOpen] = useState(!!method || !!shipping);
  const [dateOpen, setDateOpen] = useState(!!deadline);
  const query = useSupplyOrders(scope);
  const { message, canRetry } = useOrderError(query.error);
  const orders = useMemo(() => {
    const byId = new Map<string, SupplyOrder>();
    for (const page of query.data?.pages ?? []) {
      for (const order of page.content) byId.set(order.id, order);
    }
    return [...byId.values()];
  }, [query.data?.pages]);
  const product = useOrderProduct(scope, orders);
  const term = normalizeSearchText(search);
  const matching = orders.filter((order) => {
    if (method && order.selectionMethod !== method) return false;
    if (shipping && order.shippingResponsibility !== shipping) return false;
    if (deadline && (!order.deliveryDeadline || dateKey.format(new Date(order.deliveryDeadline)) !== deadline)) return false;
    if (!term) return true;
    const { code, name } = product(order);
    return normalizeSearchText([order.code, code, name].join(' ')).includes(term);
  });
  const filtered = matching.filter((order) => !status || order.status === status);
  if (sort) filtered.sort((a, b) => {
    if (!a.deliveryDeadline || !b.deliveryDeadline) return Number(!a.deliveryDeadline) - Number(!b.deliveryDeadline);
    return (Date.parse(a.deliveryDeadline) - Date.parse(b.deliveryDeadline)) * (sort === 'desc' ? -1 : 1);
  });
  const totalPages = Math.ceil(filtered.length / pageSize);
  const requested = Number(params.get('page'));
  const page = Number.isSafeInteger(requested) && requested > 0 ? Math.min(requested, Math.max(0, totalPages - 1)) : 0;
  const start = page * pageSize;
  const rows = filtered.slice(start, start + pageSize);
  const SortIcon = sort === 'desc' ? ArrowDown : sort === 'asc' ? ArrowUp : ArrowUpDown;

  function update(key: string, value: string) {
    const next = new URLSearchParams(params);
    next.delete('page');
    if (key === 'reset') {
      for (const field of ['method', 'shipping', 'deadline']) next.delete(field);
    } else if (value) next.set(key, value);
    else next.delete(key);
    setParams(next);
    setUrlParams(next, { replace: true });
  }

  const columns: TableColumn<SupplyOrder>[] = [
    { key: 'code', title: 'Mã đơn', className: 'w-[14%] min-w-36 pl-6!', render: (order) => {
      const next = new URLSearchParams(params);
      next.set('order', order.id);
      return <Link to={{ search: next.toString() }} className="font-semibold wrap-anywhere text-link after:absolute after:inset-0 hover:underline"
        aria-label={`Xem đơn ${order.code}`}>{order.code}</Link>;
    } },
    { key: 'product', title: 'Sản phẩm', className: 'w-[18%] min-w-40 font-medium wrap-anywhere',
      render: (order) => product(order).name ?? product(order).code ?? 'Chưa có tên sản phẩm' },
    { key: 'quantity', title: 'Số lượng', className: 'w-[11%] min-w-28 sm:whitespace-nowrap max-sm:text-right max-sm:wrap-anywhere',
      render: (order) => formatQuantity(order.requestedQuantity, product(order).unitCode) },
    { key: 'method', title: 'Hình thức', className: 'w-[14%] whitespace-nowrap text-on-surface-variant',
      render: (order) => selectionMethods[order.selectionMethod] },
    { key: 'deadline', className: 'w-[17%] whitespace-nowrap max-sm:text-right',
      title: <button type="button" className="inline-flex items-center gap-2 hover:text-link"
        aria-label={`Hạn giao hàng, ${sort === 'asc' ? 'tăng dần' : sort === 'desc' ? 'giảm dần' : 'chưa sắp xếp'}`}
        onClick={() => update('sort', !sort ? 'asc' : sort === 'asc' ? 'desc' : '')}>Hạn giao<SortIcon size={14} /></button>,
      render: (order) => <><span className="sm:hidden">Giao </span>{order.deliveryDeadline ? deliveryDate.format(new Date(order.deliveryDeadline)) : '—'}</> },
    { key: 'status', title: 'Trạng thái', className: 'pr-6! max-sm:col-start-2 max-sm:row-start-1 max-sm:justify-self-end', render: (order) =>
      <div className="flex items-center justify-between gap-3">
        <OrderStatus status={order.status} /><ChevronRight size={18} className="hidden text-on-surface-variant sm:block" aria-hidden="true" />
      </div> },
  ];

  return <>
    <header className="mb-8 flex flex-wrap items-center justify-between gap-4">
      <div>
        <h1 className="text-3xl font-bold">Đơn cung cấp</h1>
        <p className="mt-3 text-[15px] text-on-surface-variant">Theo dõi đơn mua hàng và chọn nhà cung cấp cho từng đơn.</p>
      </div>
      {canManage && <Button className="min-h-11 sm:w-[154px]" disabled={query.isError} onClick={() => {
        const next = new URLSearchParams(params);
        next.set('create', '1');
        setUrlParams(next);
      }}><Plus size={18} aria-hidden="true" />Tạo đơn mới</Button>}
    </header>
    <section className="overflow-hidden rounded-md border border-outline-variant bg-white">
      <div role="group" aria-label="Trạng thái đơn" className="custom-scrollbar flex justify-between gap-6 overflow-x-auto border-b border-outline-variant px-4 sm:px-6">
        {statusTabs.map(([value, label]) => <button key={value} type="button" aria-pressed={status === value}
          className="flex min-h-[60px] shrink-0 items-center gap-2.5 border-b-[3px] border-transparent pt-[3px] text-sm font-semibold text-on-surface-variant hover:text-link aria-pressed:border-primary aria-pressed:text-link"
          onClick={() => update('status', value)}>
          {label}
          <span className={`min-w-[30px] rounded-md px-2 py-1 text-xs leading-[15px] ${status === value ? 'bg-primary-container' : 'bg-surface-container-high'}`}>
            {query.isPending || query.isError ? '—' : value ? matching.filter((order) => order.status === value).length : matching.length}
          </span>
        </button>)}
      </div>
      <div className="flex flex-wrap items-center gap-3 px-4 py-5 sm:px-6">
        <div className="relative mr-auto w-full md:max-w-[420px]">
          <Input aria-label="Tìm đơn" type="search" placeholder="Tìm theo mã đơn hoặc sản phẩm"
            value={search} onChange={(e) => update('q', e.target.value)} className="h-11 min-h-11! pl-11 text-sm!" />
          <Search size={18} className="pointer-events-none absolute top-3.5 left-3.5 text-on-surface-variant" aria-hidden="true" />
        </div>
        <Button variant="secondary" className={`${filterButton} sm:w-[184px]`} aria-expanded={dateOpen}
          onClick={() => setDateOpen(!dateOpen)}><CalendarDays size={18} />{deadline ? deadline.split('-').reverse().join('/') : 'Hạn giao hàng'}</Button>
        <Button variant="secondary" className={`${filterButton} sm:w-[148px]`} aria-expanded={filtersOpen}
          onClick={() => setFiltersOpen(!filtersOpen)}><SlidersHorizontal size={18} />Bộ lọc{(method || shipping) && ' •'}<ChevronDown size={14} /></Button>
      </div>
      {(dateOpen || filtersOpen || deadline || method || shipping) && <div className="flex flex-wrap items-end gap-4 px-4 pb-5 sm:px-6">
        {dateOpen && <Input type="date" label="Ngày giao hàng" value={deadline} onChange={(e) => update('deadline', e.target.value)} />}
        {filtersOpen && <>
          <Select label="Hình thức" placeholder="" options={options('Tất cả hình thức', selectionMethods)}
            value={method} onChange={(e) => update('method', e.target.value)} />
          <Select label="Vận chuyển" placeholder="" options={options('Tất cả phương án', shippingOptions)}
            value={shipping} onChange={(e) => update('shipping', e.target.value)} />
        </>}
        {(deadline || method || shipping) && <Button variant="secondary" onClick={() => update('reset', '')}>Xóa bộ lọc</Button>}
      </div>}
      <Table caption="Danh sách đơn cung cấp" columns={columns} dataSource={rows} rowKey={(order) => order.id}
        className="[&>div]:rounded-none [&>div]:border-x-0 [&_thead]:bg-surface-container [&_th]:h-[46px] [&_th]:text-[13px] [&_tbody_tr]:relative sm:[&_td]:h-[66px]
          max-sm:[&_thead]:sr-only max-sm:[&_table]:block max-sm:[&_tbody]:block max-sm:[&_tbody_tr]:grid max-sm:[&_tbody_tr]:grid-cols-2 max-sm:[&_tbody_tr]:items-center max-sm:[&_tbody_tr]:gap-2 max-sm:[&_tbody_tr]:p-4
          max-sm:[&_td]:w-auto max-sm:[&_td]:min-w-0 max-sm:[&_td]:p-0! max-sm:[&_td:only-child]:col-span-2"
        loading={query.isPending} error={message} onRetry={canRetry ? () => void query.refetch() : undefined}
        emptyText={query.hasNextPage ? 'Chưa tìm thấy đơn trong dữ liệu đã tải.' : orders.length ? 'Không tìm thấy đơn phù hợp.' : 'Chưa có đơn cung cấp.'} />
      {query.isSuccess && <footer className="flex flex-wrap items-center justify-between gap-4 p-4 sm:px-6 [&>div]:mt-0 [&>div]:flex-wrap">
        <p role="status" className="text-sm text-on-surface-variant">
          {rows.length ? `Hiển thị ${start + 1}–${start + rows.length} trong ${filtered.length} đơn` : '0 đơn'}
          {query.hasNextPage && ' đã tải'}
        </p>
        {query.hasNextPage && <Button variant="secondary" loading={query.isFetchingNextPage} onClick={() => void query.fetchNextPage()}>Tải thêm đơn</Button>}
        <Pagination page={page} totalPages={totalPages} onPageChange={(next) => update('page', next ? String(next) : '')} />
      </footer>}
    </section>
  </>;
}
