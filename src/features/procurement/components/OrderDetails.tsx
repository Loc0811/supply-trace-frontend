import { useEffect, useState } from 'react';
import { ArrowLeft, Check, Sprout } from 'lucide-react';
import { getSessionVersion } from '@core/api/tokens';
import { useUiStore } from '@core/ui/ui.store';
import { workspaceProductFields } from '@features/catalog';
import { Button, ConfirmModal, LoadingSpinner } from '@shared/components';
import { formatDateTime, formatQuantity } from '@shared/utils/format';
import { orderErrorMessage, useOrderError, useOrderMutation, useOrderProduct, useSupplyOrder } from '../api/orders.api';
import { SupplyOrderForm } from './SupplyOrderForm';
import { SupplyInvitationPanel } from './SupplyInvitationPanel';
import { SupplyBidList } from './SupplyBidList';
import { SupplyAwardPanel } from './SupplyAwardPanel';
import { orderStatuses, selectionMethods, shippingOptions, type OrderScope, type SupplyOrder } from '../types';

const colors = {
  DRAFT: 'bg-surface-container-high text-on-surface-variant',
  OPEN_FOR_BIDDING: 'bg-primary-container text-link',
  OPEN_DIRECT: 'bg-purple-50 text-purple-800',
  BIDDING_CLOSED: 'bg-amber-50 text-amber-800',
  AWARDED: 'bg-blue-50 text-blue-800',
  COMPLETED: 'bg-primary-container text-link',
  CANCELLED: 'bg-red-50 text-error',
};

export function OrderStatus({ status }: { status: SupplyOrder['status'] }) {
  return <span className={`inline-flex min-h-7 items-center gap-2 rounded px-2.5 text-[13px] font-medium whitespace-nowrap ${colors[status]}`}>
    <span className="size-1.5 rounded-full bg-current" />{orderStatuses[status]}
  </span>;
}

function OrderProgress({ order }: { order: SupplyOrder }) {
  if (order.status === 'CANCELLED') return null;
  const bidding = order.selectionMethod === 'BIDDING';
  const steps = ['Đăng đơn', bidding ? 'Đóng thầu' : 'Phản hồi lời mời', 'Chọn nhà cung cấp', 'Tạo lô hàng', 'Hoàn tất'];
  const current = { DRAFT: 0, OPEN_FOR_BIDDING: 1, OPEN_DIRECT: 1, BIDDING_CLOSED: 2, AWARDED: 4, COMPLETED: 5 }[order.status];
  return <ol aria-label="Tiến độ đơn" className="mt-6 flex flex-col gap-3 border-t border-outline-variant pt-6 xl:flex-row xl:items-center">
    {steps.map((step, index) => <li key={step} aria-current={current === index ? 'step' : undefined}
      className="flex items-center gap-2.5 text-sm font-medium whitespace-nowrap text-on-surface-variant aria-[current=step]:font-bold aria-[current=step]:text-link xl:not-last:flex-1 xl:not-last:after:h-px xl:not-last:after:flex-1 xl:not-last:after:bg-outline-strong">
      <span className={`grid size-[26px] place-items-center rounded-full ${index < current ? 'bg-primary-container text-link'
        : index === current ? 'bg-primary text-on-primary' : 'bg-surface-container-high'}`}>
        {index < current ? <Check size={16} aria-label="Đã xong" /> : index + 1}
      </span>{step}
    </li>)}
  </ol>;
}

function Fact({ label, value }: { label: string; value: string }) {
  return <div className="min-w-0">
    <dt className="text-sm text-on-surface-variant">{label}</dt>
    <dd className="mt-1.5 font-semibold whitespace-pre-wrap wrap-anywhere">{value}</dd>
  </div>;
}

interface Props {
  scope: OrderScope;
  orderId: string;
  canManage: boolean;
  onBack: () => void;
}

export function OrderDetails({ scope, orderId, canManage, onBack }: Props) {
  const [editing, setEditing] = useState<SupplyOrder['status'] | null>(null);
  const [cancelling, setCancelling] = useState(false);
  const mutation = useOrderMutation(scope);
  const query = useSupplyOrder(scope, orderId);
  const { message, canRetry } = useOrderError(query.error, true);
  const { data: order } = query;
  const getProduct = useOrderProduct(scope, order ? [order] : []);
  useEffect(() => {
    document.getElementById('main-content')?.scrollTo({ top: 0 });
  }, [editing]);
  const back = <Button variant="secondary" onClick={onBack}
    className="min-h-11 rounded-md! border border-outline-variant bg-white! enabled:hover:bg-surface! sm:w-[204px]">
    <ArrowLeft size={17} aria-hidden="true" />Về danh sách
  </Button>;

  if (query.isPending) return <LoadingSpinner label="Đang tải đơn cung cấp..." />;
  if (query.isError || !order) return <section className="space-y-5">
    {back}
    <p role="status" className="text-sm text-on-surface-variant">{message}</p>
    {canRetry && <Button variant="secondary" onClick={() => void query.refetch()}>Thử lại</Button>}
  </section>;

  const draft = order.status === 'DRAFT';
  const direct = order.status === 'OPEN_DIRECT';
  const actionable = canManage && order.status !== 'CANCELLED' && order.status !== 'COMPLETED';
  if (actionable && editing === order.status && (draft || direct)) {
    return <SupplyOrderForm scope={scope} order={order} onClose={() => setEditing(null)} onSaved={() => setEditing(null)} />;
  }

  function submit(action: 'publish' | 'cancel') {
    mutation.mutate({ action, id: orderId }, {
      onSettled: (_, error, _input, session) => {
        if (session !== getSessionVersion()) return;
        setCancelling(false);
        const ui = useUiStore.getState();
        if (error) ui.toastError(orderErrorMessage(error));
        else ui.toastSuccess(action === 'cancel' ? 'Đã hủy đơn cung cấp.' : 'Đã phát hành đơn cung cấp.');
      },
    });
  }
  const product = getProduct(order);
  const labels = new Map([['description', 'Mô tả'], ...workspaceProductFields].map(([key, label]) => [key, label]));
  const specs = Object.entries(product.specification ?? {}).filter(([, value]) => value != null && value !== '');
  const deadlines = [
    ['Thời điểm phát hành', formatDateTime(order.publishedAt)],
    ...(order.selectionMethod === 'BIDDING' ? [
      ['Hạn nhận giá', formatDateTime(order.bidDeadline)],
      ['Thời điểm đóng thầu', formatDateTime(order.biddingClosedAt)],
    ] : []),
  ];

  return <>
    <header className="mb-8 flex flex-wrap items-center justify-between gap-4">
      <div className="min-w-0">
        <h1 className="text-3xl font-bold wrap-anywhere">Đơn {order.code}</h1>
        <p className="mt-3 text-[15px] text-on-surface-variant">Thông tin và tiến độ đơn cung cấp</p>
      </div>
      <div className="flex flex-wrap items-center gap-4"><OrderStatus status={order.status} />{back}</div>
    </header>
    <section className="rounded-md border border-outline-variant bg-white p-4 sm:p-7">
      <dl className="grid gap-6 sm:grid-cols-2 xl:grid-cols-[1.15fr_1fr_1.2fr_1.15fr] xl:items-center xl:gap-0 xl:divide-x xl:divide-outline-variant xl:[&>div:not(:first-child)]:pl-6">
        <div className="flex min-w-0 items-center gap-4 pr-3">
          <dt className="grid size-[54px] shrink-0 place-items-center rounded-md bg-primary-container text-link">
            <Sprout size={26} aria-hidden="true" /><span className="sr-only">Sản phẩm và số lượng</span>
          </dt>
          <dd className="min-w-0 wrap-anywhere">
            <strong className="text-[19px]">{product.name ?? 'Chưa có tên sản phẩm'}</strong>
            <p className="mt-1 text-[15px]">{formatQuantity(order.requestedQuantity, product.unitCode)}</p>
          </dd>
        </div>
        <Fact label="Hình thức" value={selectionMethods[order.selectionMethod]} />
        <Fact label="Vận chuyển" value={shippingOptions[order.shippingResponsibility]} />
        <Fact label="Hạn giao hàng" value={formatDateTime(order.deliveryDeadline)} />
      </dl>
      <OrderProgress order={order} />
      {actionable && <div className="mt-6 flex flex-wrap items-center gap-3 border-t border-outline-variant pt-5">
        <Button className="mr-auto text-error" variant="secondary" disabled={mutation.isPending}
          onClick={() => setCancelling(true)}>Hủy đơn</Button>
        {(draft || direct) && <Button variant={draft ? 'secondary' : 'primary'} disabled={mutation.isPending}
          onClick={() => setEditing(order.status)}>{draft ? 'Sửa bản nháp' : 'Chuyển sang đấu thầu'}</Button>}
        {draft && <Button loading={mutation.isPending && mutation.variables?.action === 'publish'}
          disabled={mutation.isPending} onClick={() => submit('publish')}>Phát hành đơn</Button>}
        <ConfirmModal isOpen={cancelling} title="Hủy đơn cung cấp?" confirmLabel="Hủy đơn" cancelLabel="Giữ đơn"
          description={`Đơn ${order.code} sẽ bị hủy. ${order.status === 'AWARDED' ? 'Lựa chọn nhà cung cấp và lô hàng liên quan cũng sẽ bị hủy. ' : ''}Bạn không thể hoàn tác thao tác này.`}
          isPending={mutation.isPending} onClose={() => setCancelling(false)} onConfirm={() => submit('cancel')} />
      </div>}
    </section>
    {order.selectionMethod === 'DIRECT' && order.status !== 'DRAFT' &&
      <SupplyInvitationPanel scope={scope} order={order} canManage={canManage} />}
    {order.selectionMethod === 'BIDDING' && order.status !== 'DRAFT' &&
      <SupplyBidList key={order.id} scope={scope} order={order} canManage={canManage} />}
    {order.status !== 'DRAFT' && <SupplyAwardPanel scope={scope} order={order} canManage={canManage} />}
    <section className="mt-6 rounded-md border border-outline-variant bg-white p-4 sm:p-7">
      <h2 className="text-[19px] font-bold">Thời hạn và thông tin sản phẩm</h2>
      <dl className="mt-6 grid gap-5 sm:grid-cols-2 xl:grid-cols-3">
        {deadlines.map(([label, value]) => <Fact key={label} label={label} value={value} />)}
      </dl>
      <p className="mt-6 border-t border-outline-variant pt-5 text-sm text-on-surface-variant">
        {order.publishedAt ? 'Thông tin sản phẩm tại thời điểm phát hành đơn.' : 'Đơn chưa phát hành. Thông tin sản phẩm lấy từ danh mục hiện tại.'}
      </p>
      <dl className="mt-5 grid gap-5 sm:grid-cols-2 xl:grid-cols-3">
        <Fact label="Mã sản phẩm" value={product.code ?? order.workspaceProductId} />
        <Fact label="Tên sản phẩm" value={product.name ?? '—'} />
        <Fact label="Đơn vị tính" value={product.unitCode ?? '—'} />
        {specs.map(([key, value]) => <Fact key={key} label={labels.get(key) ?? key}
          value={typeof value === 'object' ? JSON.stringify(value, null, 2) : String(value)} />)}
      </dl>
    </section>
  </>;
}
