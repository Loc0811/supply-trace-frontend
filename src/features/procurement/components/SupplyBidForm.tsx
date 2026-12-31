import { useEffect } from 'react';
import { useForm } from 'react-hook-form';
import { useUiStore } from '@core/ui/ui.store';
import { getSessionVersion } from '@core/api/tokens';
import { parseApiError } from '@core/api/problem';
import { Button, Input, Select } from '@shared/components';
import { formatCurrencyVnd, formatDateTime, formatQuantity } from '@shared/utils/format';
import { bidError, useBidMutation } from '../api/bids.api';
import type { OrderScope, SupplyBid, SupplyCandidate, SupplyOrder } from '../types';

export function SupplyBidForm({ scope, order, bid, candidates, disabled, onBusyChange }: {
  scope: OrderScope; order: SupplyOrder; bid?: SupplyBid; candidates: SupplyCandidate[]; disabled: boolean;
  onBusyChange: (busy: boolean) => void;
}) {
  const current = bid?.revisions.find((r) => r.current);
  const withdrawn = bid?.status === 'WITHDRAWN';
  const mutation = useBidMutation(scope, order.id);
  useEffect(() => {
    onBusyChange(mutation.isPending);
    return () => onBusyChange(false);
  }, [mutation.isPending, onBusyChange]);
  const { register, watch, handleSubmit, setError, formState: { errors } } = useForm({
    defaultValues: { product: bid?.supplierProductId ?? '', price: current?.unitPrice != null ? String(current.unitPrice) : '' },
  });
  const fields = watch();
  const eligible = candidates.filter((m) => m.supplierCompanyId === scope.companyId && m.status === 'APPROVED'
    && m.workspaceProductId === order.workspaceProductId && m.supplierProductStatus === 'ACTIVE' && m.workspaceProductStatus === 'ACTIVE');
  const options = [...new Map(eligible.map((m) => [m.supplierProductId, {
    value: m.supplierProductId, label: m.supplierProductCode + ' • ' + m.supplierProductName,
  }])).values()];
  if (bid && !options.some((o) => o.value === bid.supplierProductId)) {
    options.push({ value: bid.supplierProductId, label: 'Sản phẩm nguồn không còn khả dụng' });
  }
  const busy = mutation.isPending || disabled;
  const amount = Number(fields.price.replace(',', '.')) * order.requestedQuantity;
  return <form noValidate onSubmit={handleSubmit((data) => {
    if (busy) return;
    mutation.mutate({ action: 'submit', payload: { supplierProductId: data.product, unitPrice: Number(data.price.replace(',', '.')) } }, {
      onSuccess: (_, __, session) => {
        if (session === getSessionVersion()) useUiStore.getState().toastSuccess('Đã gửi báo giá.');
      },
      onError: (error, _, session) => {
        if (session !== getSessionVersion()) return;
        const problem = parseApiError(error);
        if (problem.status === 400) {
          if (problem.fieldErrors.supplierProductId) setError('product', { message: 'Chọn sản phẩm hợp lệ.' }, { shouldFocus: true });
          if (problem.fieldErrors.unitPrice) setError('price', { message: 'Kiểm tra lại đơn giá.' }, { shouldFocus: !problem.fieldErrors.supplierProductId });
          if (problem.fieldErrors.supplierProductId || problem.fieldErrors.unitPrice) return;
        }
        useUiStore.getState().toastError(bidError(error));
      },
    });
  })} className="grid items-stretch gap-5 xl:grid-cols-[minmax(0,1fr)_minmax(280px,1fr)]">
    <fieldset disabled={busy} className="min-w-0 space-y-6 rounded-md border border-outline-variant bg-white p-4 sm:p-6">
      <h2 className="text-lg font-semibold">{withdrawn ? 'Nộp lại báo giá' : bid ? 'Điều chỉnh đơn giá' : 'Gửi báo giá'}</h2>
      <Select label="Sản phẩm tại nguồn" required placeholder="Chọn sản phẩm đã liên kết" options={options} disabled={busy || !!bid}
        {...register('product', { validate: (v) => eligible.some((m) => m.supplierProductId === v) || 'Chọn sản phẩm đang có liên kết được duyệt.' })}
        error={errors.product?.message} />
      {bid && <p className="text-sm text-on-surface-variant">Các lần báo giá giữ nguyên sản phẩm nguồn ban đầu.</p>}
      <Input label={'Đơn giá mới (đ/' + (order.productSnapshot.unitCode ?? 'đơn vị') + ')'} required inputMode="decimal"
        {...register('price', { validate: (v) => /^\d{1,16}([.,]\d{1,2})?$/.test(v.trim())
          && Number(v.replace(',', '.')) >= 0.01 || 'Nhập đơn giá từ 0,01, tối đa 16 chữ số nguyên và 2 chữ số thập phân.' })}
        error={errors.price?.message} />
      {!eligible.length && <p className="text-sm text-on-surface-variant">Chưa có sản phẩm đủ điều kiện tham gia phiên thầu này.</p>}
      <Button type="submit" className="min-h-11 w-full" loading={mutation.isPending} disabled={busy || !eligible.length}>
        {withdrawn ? 'Nộp lại báo giá' : bid ? 'Gửi giá mới' : 'Gửi báo giá'}
      </Button>
    </fieldset>
    <aside className="min-w-0 space-y-6 rounded-md border border-outline-variant bg-white p-4 sm:p-6">
      <h2 className="text-lg font-semibold">Giá trị đề nghị</h2>
      <p className="text-3xl font-bold wrap-anywhere">{formatCurrencyVnd(Number.isFinite(amount) ? amount : 0)}</p>
      <dl className="divide-y divide-outline-variant text-sm">
        {[['Số lượng', formatQuantity(order.requestedQuantity, order.productSnapshot.unitCode)], ['Hạn nhận giá', formatDateTime(order.bidDeadline)],
          ['Hạn giao', formatDateTime(order.deliveryDeadline)]].map(([label, value]) =>
          <div key={label} className="flex justify-between gap-3 py-4"><dt className="text-on-surface-variant">{label}</dt>
            <dd className="text-right font-semibold">{value}</dd></div>)}
      </dl>
      <p className="text-sm text-on-surface-variant">Báo giá kín. Bạn chỉ xem được báo giá và các lần điều chỉnh của công ty mình.</p>
    </aside>
  </form>;
}

