import { useEffect, useRef, useState } from 'react';
import { useForm } from 'react-hook-form';
import { useAuthStore } from '@core/auth/auth.store';
import { getSessionVersion } from '@core/api/tokens';
import { parseApiError } from '@core/api/problem';
import { useUiStore } from '@core/ui/ui.store';
import { useWorkspaceList } from '@features/workspaces';
import { Button, ConfirmModal, Input, LoadingSpinner, Pagination, Table, type TableColumn } from '@shared/components';
import { formatCurrencyVnd, formatDateTime } from '@shared/utils/format';
import { bidError, useBidMutation, useSupplyBids } from '../api/bids.api';
import { useSupplyCandidates } from '../api/invitations.api';
import { SupplyBidForm } from './SupplyBidForm';
import type { OrderScope, SupplyBid, SupplyBidRevision, SupplyOrder } from '../types';

const statusLabels: Record<string, string> = { SUBMITTED: 'Đã nộp', WITHDRAWN: 'Đã rút', SELECTED: 'Đã chọn', NOT_SELECTED: 'Không được chọn' };
const localTime = (v: string | null) => v ? new Date(Date.parse(v) + 7 * 3600_000).toISOString().slice(0, 16) : '';

function ReopenBiddingForm({ scope, order }: { scope: OrderScope; order: SupplyOrder }) {
  const mutation = useBidMutation(scope, order.id);
  const { register, handleSubmit, setError, formState: { errors } } = useForm({
    defaultValues: { bidDeadline: '', deliveryDeadline: localTime(order.deliveryDeadline) },
  });
  return <form noValidate className="space-y-5 rounded-md border border-outline-variant bg-white p-4 sm:p-6" onSubmit={handleSubmit((data) => {
    if (mutation.isPending) return;
    mutation.mutate({ action: 'reopen-bidding', payload: { bidDeadline: new Date(data.bidDeadline + '+07:00').toISOString(),
      ...(data.deliveryDeadline ? { deliveryDeadline: new Date(data.deliveryDeadline + '+07:00').toISOString() } : {}) } }, {
      onSuccess: (_, __, session) => {
        if (session === getSessionVersion()) useUiStore.getState().toastSuccess('Đã mở lại phiên thầu.');
      },
      onError: (error, _, session) => {
        if (session !== getSessionVersion()) return;
        const problem = parseApiError(error);
        if (problem.status === 400) {
          const fields = ['bidDeadline', 'deliveryDeadline'] as const;
          const invalid = fields.filter((f) => problem.fieldErrors[f]);
          invalid.forEach((f, i) => setError(f, { message: 'Kiểm tra lại thời hạn.' }, { shouldFocus: i === 0 }));
          if (invalid.length) return;
        }
        useUiStore.getState().toastError(bidError(error));
      },
    });
  })}>
    <h2 className="text-lg font-semibold">Mở lại thầu</h2>
    <fieldset disabled={mutation.isPending} className="grid gap-4 sm:grid-cols-2">
      <Input label="Hạn nhận giá mới" required type="datetime-local"
        {...register('bidDeadline', { deps: 'deliveryDeadline', validate: (v) =>
          !!v && Date.parse(v + '+07:00') > Date.now() || 'Chọn hạn nhận giá trong tương lai.' })} error={errors.bidDeadline?.message} />
      <Input label="Hạn giao hàng" type="datetime-local" required={!!order.deliveryDeadline}
        {...register('deliveryDeadline', { validate: (v, data) => {
          if (!v) return !order.deliveryDeadline || 'Hãy nhập hạn giao hàng mới.';
          if (Date.parse(v + '+07:00') <= Date.now()) return 'Chọn hạn giao hàng trong tương lai.';
          return !data.bidDeadline || v > data.bidDeadline || 'Hạn giao phải sau hạn nhận giá.';
        } })} error={errors.deliveryDeadline?.message} />
    </fieldset>
    <p className="text-sm text-on-surface-variant">Giờ Việt Nam (GMT+7). Các báo giá cũ và lịch sử điều chỉnh vẫn được giữ lại.</p>
    <Button type="submit" loading={mutation.isPending}>Mở lại thầu</Button>
  </form>;
}

export function SupplyBidList({ scope, order, canManage }: { scope: OrderScope; order: SupplyOrder; canManage: boolean }) {
  const [page, setPage] = useState(0);
  const [now, setNow] = useState(Date.now);
  const [confirm, setConfirm] = useState<'withdraw' | 'close-bidding' | null>(null);
  const [formBusy, setFormBusy] = useState(false);
  const hasSupply = useAuthStore((s) => !!s.actor?.bundles.includes('SUPPLY'));
  const workspaces = useWorkspaceList(scope.companyId);
  const isOwner = workspaces.data?.some((w) => w.id === scope.workspaceId && w.ownerCompanyId === scope.companyId);
  const supplier = workspaces.isSuccess && !isOwner && hasSupply;
  const bids = useSupplyBids(scope, order.id, page);
  const mappings = useSupplyCandidates(scope, true);
  const mutation = useBidMutation(scope, order.id);
  const expired = !!order.bidDeadline && Date.parse(order.bidDeadline) <= now;
  const open = order.status === 'OPEN_FOR_BIDDING' && !expired;
  const reopen = order.status === 'BIDDING_CLOSED' || order.status === 'OPEN_FOR_BIDDING' && expired;
  const rows = (bids.data?.content ?? []).filter((b) => canManage || b.supplierCompanyId === scope.companyId);
  const own = rows.find((b) => b.supplierCompanyId === scope.companyId);
  const busy = mutation.isPending || formBusy || bids.isFetching;
  const error = bids.error || mappings.error || workspaces.error;
  useEffect(() => {
    if (error) useUiStore.getState().toastError(bidError(error));
  }, [error]);
  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(timer);
  }, []);
  const refreshedDeadline = useRef<string | null>(null);
  useEffect(() => {
    if (order.status === 'OPEN_FOR_BIDDING' && expired && refreshedDeadline.current !== order.bidDeadline) {
      refreshedDeadline.current = order.bidDeadline;
      void bids.refetch();
    }
  }, [expired, order.status, order.bidDeadline, bids.refetch]);

  const names = (bid: SupplyBid) => mappings.data?.find((m) => m.supplierCompanyId === bid.supplierCompanyId && m.supplierProductId === bid.supplierProductId);
  const price = (value: number | null | undefined) => value == null ? 'Giá được ẩn' : formatCurrencyVnd(value);
  const historyColumns: TableColumn<SupplyBidRevision>[] = [
    { key: 'revision', title: 'Phiên bản', render: (r) => String(r.revisionNumber).padStart(2, '0') },
    { key: 'price', title: 'Đơn giá', render: (r) => price(r.unitPrice) },
    { key: 'date', title: 'Thời điểm', render: (r) => formatDateTime(r.submittedAt) },
    { key: 'current', title: 'Hiệu lực', render: (r) => r.current ? 'Hiện tại' : 'Đã thay thế' },
  ];
  const columns: TableColumn<SupplyBid>[] = [
    { key: 'supplier', title: 'Nhà cung cấp / Sản phẩm', render: (b) => {
      const name = names(b);
      return <div className="max-w-64 wrap-anywhere"><strong>{name?.supplierCompanyName ?? b.supplierCompanyId}</strong>
        <p className="mt-1 text-sm text-on-surface-variant">{name ? name.supplierProductCode + ' • ' + name.supplierProductName : b.supplierProductId}</p></div>;
    } },
    { key: 'price', title: 'Đơn giá', render: (b) => price(b.revisions.find((r) => r.current)?.unitPrice) },
    { key: 'date', title: 'Gửi lúc', render: (b) => formatDateTime(b.revisions.find((r) => r.current)?.submittedAt) },
    { key: 'status', title: 'Trạng thái', render: (b) => statusLabels[b.status] ?? b.status },
    { key: 'history', title: 'Lịch sử', render: (b) => <details>
      <summary className="cursor-pointer whitespace-nowrap text-link">{b.revisions.length} lần báo giá</summary>
      <div className="mt-3 min-w-64"><Table caption="Các lần báo giá" columns={historyColumns}
        dataSource={[...b.revisions].sort((a, b) => b.revisionNumber - a.revisionNumber)} rowKey={(r) => r.id} emptyText="Không có dữ liệu phiên bản được chia sẻ." /></div>
    </details> },
  ];
  return <section aria-label="Đấu thầu cung cấp" className="mt-6 space-y-6">
    <div className="grid gap-4 md:grid-cols-3">
      {[['Phiên thầu', open ? 'Đang nhận giá' : reopen ? 'Đã đóng nhận giá' : 'Đã kết thúc'],
        ['Hạn nhận giá', formatDateTime(order.bidDeadline)], ['Hạn giao', formatDateTime(order.deliveryDeadline)]].map(([label, value]) =>
        <div key={label} className="rounded-md border border-outline-variant bg-white p-5">
          <p className="text-sm text-on-surface-variant">{label}</p><p className="mt-3 text-xl font-bold wrap-anywhere">{value}</p>
        </div>)}
    </div>
    {supplier && open && bids.isSuccess && mappings.isSuccess && <SupplyBidForm
      scope={scope} order={order} bid={own}
      candidates={mappings.data} disabled={mutation.isPending || bids.isFetching} onBusyChange={setFormBusy} />}
    {supplier && open && (bids.isPending || mappings.isPending) && <LoadingSpinner label="Đang tải báo giá..." />}
    {supplier && own?.status === 'SUBMITTED' && open &&
      <Button variant="secondary" disabled={busy} onClick={() => setConfirm('withdraw')}>Rút báo giá</Button>}
    {supplier && !open && <p role="status" className="text-sm text-on-surface-variant">Phiên thầu đã đóng hoặc kết thúc. Bạn vẫn xem được lịch sử báo giá.</p>}
    <div className="overflow-hidden rounded-md border border-outline-variant bg-white">
      <h2 className="p-5 text-lg font-semibold">{canManage ? 'Lịch sử nhận giá' : 'Các lần báo giá của công ty'}</h2>
      {bids.isError && parseApiError(bids.error).status === 403
        ? <p className="px-5 pb-5 text-sm text-on-surface-variant">Bạn không có quyền xem mục này.</p>
        : <Table caption="Danh sách báo giá" columns={columns} dataSource={rows} rowKey={(b) => b.id} loading={bids.isPending}
          error={bids.isError ? 'Chưa tải được báo giá.' : undefined} onRetry={() => void bids.refetch()} emptyText="Chưa có báo giá." />}
      <div className="px-5 pb-5"><Pagination page={page} totalPages={bids.data?.totalPages ?? 0} onPageChange={setPage} /></div>
    </div>
    {mappings.isError && <Button variant="secondary" onClick={() => void mappings.refetch()}>Tải lại liên kết sản phẩm</Button>}
    {workspaces.isError && <Button variant="secondary" onClick={() => void workspaces.refetch()}>Tải lại thông tin không gian</Button>}
    {canManage && order.status === 'OPEN_FOR_BIDDING' && <div className="space-y-4 rounded-md border border-outline-variant bg-white p-5">
      <h2 className="text-lg font-semibold">{expired ? 'Đã hết hạn nhận giá' : 'Đóng phiên trước hạn?'}</h2>
      <p className="text-sm text-on-surface-variant">Nhà cung cấp không thể thay đổi giá sau khi đóng phiên.</p>
      <Button disabled={busy} onClick={() => setConfirm('close-bidding')}>Đóng nhận giá{expired ? '' : ' sớm'}</Button>
    </div>}
    {canManage && reopen && <ReopenBiddingForm key={order.version + ':' + order.bidDeadline} scope={scope} order={order} />}
    <ConfirmModal isOpen={!!confirm} title={confirm === 'withdraw' ? 'Rút báo giá?' : 'Đóng nhận giá?'}
      description={confirm === 'withdraw' ? 'Báo giá hiện tại sẽ được rút. Bạn có thể gửi giá mới khi phiên còn mở.' : 'Nhà cung cấp sẽ không thể nộp hoặc sửa giá cho đến khi bạn mở lại thầu.'}
      confirmLabel="Xác nhận" cancelLabel="Quay lại" isPending={mutation.isPending} onClose={() => setConfirm(null)}
      onConfirm={() => {
        if (!confirm || mutation.isPending) return;
        mutation.mutate({ action: confirm }, {
          onSettled: (_, error, action, session) => {
            if (session !== getSessionVersion()) return;
            setConfirm(null);
            if (error) useUiStore.getState().toastError(bidError(error));
            else useUiStore.getState().toastSuccess(action.action === 'withdraw' ? 'Đã rút báo giá.' : 'Đã đóng nhận giá.');
          },
        });
      }} />
  </section>;
}

