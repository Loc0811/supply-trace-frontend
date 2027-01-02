import { createIdempotencyKey } from '@core/api/idempotency';
import { parseApiError } from '@core/api/problem';
import { getSessionVersion } from '@core/api/tokens';
import { useAuthStore } from '@core/auth/auth.store';
import { useUiStore } from '@core/ui/ui.store';
import { Button, ConfirmModal, DateTimePicker, FormField, Pagination, Select, Table, type TableColumn } from '@shared/components';
import { controlClassName } from '@shared/components/formStyles';
import { formatCurrencyVnd, formatDateTime, formatQuantity } from '@shared/utils/format';
import { useEffect, useRef, useState } from 'react';
import { Controller, useForm } from 'react-hook-form';
import { Link } from 'react-router-dom';
import { awardError, useAwardMutation, useSupplyAwards } from '../api/awards.api';
import { useSupplyBids } from '../api/bids.api';
import { useSupplyCandidates } from '../api/invitations.api';
import type { AwardAction, OrderScope, RevokeSupplyAward, SupplyAward, SupplyBid, SupplyOrder } from '../types';
import { BidHistoryDetails } from './BidHistoryDetails';

const modes = [
  { value: 'OPEN_FOR_BIDDING', label: 'Mở lại đấu thầu' },
  { value: 'OPEN_DIRECT', label: 'Mời cung cấp trực tiếp' },
  { value: 'BIDDING_CLOSED', label: 'Chọn lại từ báo giá còn lại' },
];
const localTime = (v: string | null) => v ? new Date(Date.parse(v) + 7 * 3600_000).toISOString().slice(0, 16) : '';

export function SupplyAwardPanel({ scope, order, canManage }: { scope: OrderScope; order: SupplyOrder; canManage: boolean }) {
  const [page, setPage] = useState(0);
  const [bidPage, setBidPage] = useState(0);
  const [selectedId, setSelectedId] = useState('');
  const [now, setNow] = useState(Date.now);
  const [confirmation, setConfirmation] = useState<AwardAction | null>(null);
  const [revokeDraft, setRevokeDraft] = useState<RevokeSupplyAward | null>(null);
  const awards = useSupplyAwards(scope, order.id, page);
  const latest = useSupplyAwards(scope, order.id, 0);
  const mutation = useAwardMutation(scope, order.id);
  const attempt = useRef<{ body: string; key: string } | null>(null);
  const canSupply = useAuthStore((s) => !!s.actor?.bundles.includes('SUPPLY'));
  const ready = canManage && order.selectionMethod === 'BIDDING' && (order.status === 'BIDDING_CLOSED'
    || order.status === 'OPEN_FOR_BIDDING' && !!order.bidDeadline && Date.parse(order.bidDeadline) <= now);
  const bids = useSupplyBids(scope, order.id, bidPage, ready);
  const mappings = useSupplyCandidates(scope, true);
  const active = latest.data?.content.find((a) => a.status === 'ACTIVE');
  const selected = bids.data?.content.find((b) => b.id === selectedId && b.status === 'SUBMITTED');
  const current = selected?.revisions.find((r) => r.current);
  const busy = mutation.isPending;
  const error = awards.error || latest.error || mappings.error || (ready && bids.error);
  useEffect(() => { if (error) useUiStore.getState().toastError(awardError(error)); }, [error]);
  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(timer);
  }, []);
  const { control, register, watch, handleSubmit, setError, reset, formState: { errors } } = useForm({
    defaultValues: { reason: '', reopenMode: 'OPEN_FOR_BIDDING' as RevokeSupplyAward['reopenMode'],
      newBidDeadline: '', newDeliveryDeadline: localTime(order.deliveryDeadline) },
  });
  useEffect(() => {
    reset({ reason: '', reopenMode: 'OPEN_FOR_BIDDING', newBidDeadline: '',
      newDeliveryDeadline: localTime(order.deliveryDeadline) });
  }, [active?.id, order.deliveryDeadline, reset]);
  const mode = watch('reopenMode');
  const name = (a: { supplierCompanyId: string; supplierProductId: string }) => mappings.data?.find((m) =>
    m.supplierCompanyId === a.supplierCompanyId && m.supplierProductId === a.supplierProductId);
  const money = (value?: number | null) => value == null ? 'Giá được ẩn' : formatCurrencyVnd(value);

  function execute() {
    if (!confirmation || busy) return;
    const input: AwardAction = { ...confirmation, attemptKey: '' };
    if (input.action === 'revoke' && (!active || active.id !== input.id || !revokeDraft)) return;
    const body = JSON.stringify(input);
    if (attempt.current?.body !== body) attempt.current = { body, key: createIdempotencyKey('supply-award') };
    input.attemptKey = attempt.current.key;
    mutation.mutate(input, {
      onSuccess: (_, action, session) => {
        if (session !== getSessionVersion()) return;
        setConfirmation(null); setRevokeDraft(null); setSelectedId(''); setPage(0);
        useUiStore.getState().toastSuccess(action.action === 'award' ? 'Đã chọn nhà cung cấp và tạo lô hàng.' : 'Đã thu hồi lựa chọn và mở chọn lại.');
        attempt.current = null;
      },
      onError: (error, action, session) => {
        if (session !== getSessionVersion()) return;
        setConfirmation(null);
        const problem = parseApiError(error);
        if (problem.status === 400 && action.action === 'revoke') {
          const fields = ['reason', 'reopenMode', 'newBidDeadline', 'newDeliveryDeadline'] as const;
          const invalid = fields.filter((f) => problem.fieldErrors[f]);
          invalid.forEach((f, i) => setError(f, { message: 'Kiểm tra lại giá trị này.' }, { shouldFocus: i === 0 }));
          if (invalid.length) return;
        }
        useUiStore.getState().toastError(awardError(error));
      },
    });
  }

  const comparison: TableColumn<SupplyBid>[] = [
    { key: 'select', title: 'Chọn', render: (b) => <input type="radio" name="awardBid" aria-label={'Chọn ' + (name(b)?.supplierCompanyName ?? b.supplierCompanyId)}
      checked={selectedId === b.id} disabled={busy || bids.isFetching || b.status !== 'SUBMITTED' || b.revisions.find((r) => r.current)?.unitPrice == null}
      onChange={() => setSelectedId(b.id)} className="size-4 accent-link" /> },
    { key: 'supplier', title: 'Nhà cung cấp', render: (b) => {
      const mapping = name(b);
      return <div className="max-w-64 wrap-anywhere"><strong>{mapping?.supplierCompanyName ?? b.supplierCompanyId}</strong>
        <p className="mt-1 text-sm text-on-surface-variant">{mapping ? mapping.supplierProductCode + ' • ' + mapping.supplierProductName : b.supplierProductId}</p></div>;
    } },
    { key: 'date', title: 'Gửi lúc', render: (b) => formatDateTime(b.revisions.find((r) => r.current)?.submittedAt) },
    { key: 'price', title: 'Đơn giá', render: (b) => money(b.revisions.find((r) => r.current)?.unitPrice) },
    { key: 'total', title: 'Thành tiền', render: (b) => {
      const price = b.revisions.find((r) => r.current)?.unitPrice;
      return money(price == null ? null : price * order.requestedQuantity);
    } },
    { key: 'history', title: 'Lịch sử', render: (b) => <BidHistoryDetails revisions={b.revisions} /> },
  ];
  const history: TableColumn<SupplyAward>[] = [
    { key: 'supplier', title: 'Nhà cung cấp', render: (a) => <span className="wrap-anywhere">{name(a)?.supplierCompanyName ?? a.supplierCompanyId}</span> },
    { key: 'price', title: 'Đơn giá đã chọn', render: (a) => money(a.unitPrice) },
    { key: 'time', title: 'Thời điểm chọn', render: (a) => formatDateTime(a.selectedAt) },
    { key: 'status', title: 'Trạng thái', render: (a) => a.status === 'ACTIVE' ? 'Đang được chọn' : 'Đã thu hồi' },
    { key: 'reason', title: 'Thu hồi', render: (a) => <div className="max-w-80 whitespace-pre-wrap wrap-anywhere">
      {a.revocationReason ?? '—'}{a.revokedAt && <p className="mt-1 text-xs text-on-surface-variant">{formatDateTime(a.revokedAt)}</p>}</div> },
    { key: 'batch', title: 'Mã lô', render: (a) => <span className="text-xs wrap-anywhere">{a.batchId ?? '—'}</span> },
  ];
  return <section aria-label="Kết quả lựa chọn nhà cung cấp" className="mt-6 space-y-6">
    {ready && <div className="overflow-hidden rounded-md border border-outline-variant bg-white">
      <h2 className="p-5 text-lg font-semibold">Chọn nhà cung cấp</h2>
      <p className="px-5 pb-5 text-sm text-on-surface-variant">Mỗi dòng hiển thị báo giá mới nhất của nhà cung cấp. Chọn một báo giá để xác nhận.</p>
      <Table caption="So sánh báo giá" columns={comparison} dataSource={bids.data?.content ?? []} rowKey={(b) => b.id}
        loading={bids.isPending} error={bids.isError ? 'Chưa tải được báo giá.' : undefined}
        onRetry={bids.error && parseApiError(bids.error).status === 403 ? undefined : () => void bids.refetch()} emptyText="Chưa có báo giá để lựa chọn." />
      <div className="p-5"><Pagination page={bidPage} totalPages={bids.data?.totalPages ?? 0} onPageChange={(p) => { setBidPage(p); setSelectedId(''); }} /></div>
      <footer className="flex flex-wrap items-center justify-between gap-4 border-t border-outline-variant p-5">
        <div className="min-w-0"><p className="text-sm text-on-surface-variant">Đang chọn</p>
          <strong className="wrap-anywhere">{selected ? name(selected)?.supplierCompanyName ?? selected.supplierCompanyId : 'Chưa chọn nhà cung cấp'}</strong></div>
        <p className="font-bold">{current?.unitPrice != null ? money(current.unitPrice * order.requestedQuantity) : '—'}</p>
        <Button disabled={busy || !selected || current?.unitPrice == null || bids.isFetching || !latest.isSuccess || !!active}
          onClick={() => selected && setConfirmation({ action: 'award', payload: { bidId: selected.id }, attemptKey: '' })}>Xác nhận chọn nhà cung cấp</Button>
      </footer>
    </div>}
    {active && <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_minmax(0,1.5fr)]">
      <section className="min-w-0 space-y-5 rounded-md border border-outline-variant bg-white p-5 sm:p-6">
        <h2 className="text-lg font-semibold">Nhà cung cấp đã chọn</h2>
        <h3 className="text-2xl font-bold wrap-anywhere">{name(active)?.supplierCompanyName ?? active.supplierCompanyId}</h3>
        <dl className="space-y-4 text-sm">
          {[['Đơn giá', money(active.unitPrice)], ['Khối lượng', formatQuantity(order.requestedQuantity, order.productSnapshot.unitCode)],
            ['Tổng giá trị', money(active.unitPrice * order.requestedQuantity)], ['Thời điểm chọn', formatDateTime(active.selectedAt)],
            ['Mã lô', active.batchId]].map(([label, value]) => <div key={label} className="flex justify-between gap-4 border-b border-outline-variant pb-3">
              <dt className="shrink-0 text-on-surface-variant">{label}</dt><dd className="text-right font-semibold wrap-anywhere">{value}</dd></div>)}
        </dl>
        {canSupply && active.supplierCompanyId === scope.companyId && <Link className="inline-block text-link underline"
          to={'/home/supplier/batches?batch=' + encodeURIComponent(active.batchId) + '&workspace=' + encodeURIComponent(scope.workspaceId)}>Mở lô cung cấp</Link>}
        {canManage && <Link className="inline-block text-link underline"
          to={'/workspaces/' + scope.workspaceId + '/batches?batch=' + encodeURIComponent(active.batchId)}>Xem lô trong không gian</Link>}
      </section>
      {canManage && order.status === 'AWARDED' && <form noValidate className="min-w-0 space-y-5 rounded-md border border-outline-variant bg-white p-5 sm:p-6"
        onSubmit={handleSubmit((data) => {
          const payload: RevokeSupplyAward = { reason: data.reason.trim(), reopenMode: data.reopenMode,
            ...(data.reopenMode === 'OPEN_FOR_BIDDING' ? { newBidDeadline: new Date(data.newBidDeadline + '+07:00').toISOString() } : {}),
            ...(data.newDeliveryDeadline ? { newDeliveryDeadline: new Date(data.newDeliveryDeadline + '+07:00').toISOString() } : {}) };
          setRevokeDraft(payload); setConfirmation({ action: 'revoke', payload, id: active.id, attemptKey: '' });
        })}>
        <h2 className="text-lg font-semibold">Thu hồi và chọn lại</h2>
        <p className="text-sm text-on-surface-variant">Chỉ thu hồi khi lô chưa được phân bổ vận chuyển. Lịch sử lựa chọn được giữ lại.</p>
        <fieldset disabled={busy} className="min-w-0 space-y-5">
          <FormField id="supply-revoke-reason" label="Lý do bắt buộc" required error={errors.reason?.message}>
            <textarea id="supply-revoke-reason" rows={3} className={controlClassName} aria-invalid={!!errors.reason}
              aria-describedby={errors.reason ? 'supply-revoke-reason-error' : undefined}
              {...register('reason', { validate: (v) => v.trim().length > 0 && v.trim().length <= 2000 || 'Nhập lý do từ 1 đến 2000 ký tự.' })} />
          </FormField>
          <Select label="Phương án sau thu hồi" placeholder="" options={modes}
            {...register('reopenMode', { deps: ['newBidDeadline', 'newDeliveryDeadline'] })} />
          {mode === 'OPEN_FOR_BIDDING' && <Controller name={'newBidDeadline'} control={control} rules={{ deps: 'newDeliveryDeadline', validate: (v, data) => data.reopenMode !== 'OPEN_FOR_BIDDING'
              || !!v && Date.parse(v + '+07:00') > Date.now() || 'Chọn hạn nhận giá trong tương lai.' }} render={({ field }) => <DateTimePicker {...field} label="Hạn nhận giá mới" required error={errors.newBidDeadline?.message} />} />}
          <Controller name={'newDeliveryDeadline'} control={control} rules={{ validate: (v, data) => {
              if (!v) return !order.deliveryDeadline || 'Hãy cập nhật hạn giao hàng.';
              const date = Date.parse(v + '+07:00');
              if (date <= Date.now()) return 'Chọn hạn giao trong tương lai.';
              const bid = data.reopenMode === 'OPEN_FOR_BIDDING' ? data.newBidDeadline ? Date.parse(data.newBidDeadline + '+07:00') : null
                : data.reopenMode === 'BIDDING_CLOSED' ? order.bidDeadline ? Date.parse(order.bidDeadline) : Date.now() : null;
              return bid == null || date > bid || 'Hạn giao phải sau hạn nhận giá.';
            } }} render={({ field }) => <DateTimePicker {...field} label="Hạn giao hàng" required={!!order.deliveryDeadline} error={errors.newDeliveryDeadline?.message} />} />
          <p className="text-xs text-on-surface-variant">Giờ Việt Nam (GMT+7)</p>
          <Button type="submit" variant="danger" loading={busy}>Xác nhận thu hồi</Button>
        </fieldset>
      </form>}
    </div>}
    <section className="overflow-hidden rounded-md border border-outline-variant bg-white">
      <h2 className="p-5 text-lg font-semibold">Lịch sử lựa chọn</h2>
      {awards.error && parseApiError(awards.error).status === 403
        ? <p className="px-5 pb-5 text-sm text-on-surface-variant">Bạn không có quyền xem mục này.</p>
        : <Table caption="Lịch sử lựa chọn nhà cung cấp" columns={history} dataSource={awards.data?.content ?? []} rowKey={(a) => a.id}
          loading={awards.isPending} error={awards.isError ? 'Chưa tải được lịch sử lựa chọn.' : undefined} onRetry={() => void awards.refetch()}
          emptyText="Chưa có quyết định lựa chọn nhà cung cấp." />}
      <div className="px-5 pb-5"><Pagination page={page} totalPages={awards.data?.totalPages ?? 0} onPageChange={setPage} /></div>
    </section>
    {latest.isError && page > 0 && <Button variant="secondary" onClick={() => void latest.refetch()}>Tải lại kết quả hiện tại</Button>}
    {mappings.isError && <Button variant="secondary" onClick={() => void mappings.refetch()}>Tải lại tên nhà cung cấp</Button>}
    <ConfirmModal isOpen={!!confirmation} title={confirmation?.action === 'award' ? 'Chọn nhà cung cấp?' : 'Thu hồi lựa chọn?'}
      description={confirmation?.action === 'award' ? 'Xác nhận báo giá đã chọn. Hệ thống sẽ tạo lô hàng theo quyết định này.' : 'Lô của quyết định hiện tại sẽ bị hủy. Đơn sẽ được mở theo phương án bạn đã chọn.'}
      confirmLabel="Xác nhận" cancelLabel="Quay lại" variant={confirmation?.action === 'award' ? 'primary' : 'danger'}
      isPending={busy} onConfirm={execute} onClose={() => setConfirmation(null)} />
  </section>;
}

