import { createIdempotencyKey } from '@core/api/idempotency';
import { parseApiError } from '@core/api/problem';
import { getSessionVersion } from '@core/api/tokens';
import { useUiStore } from '@core/ui/ui.store';
import { useProducts, useUnits, workspaceProducts } from '@features/catalog';
import { Button, DateTimePicker, Input, LoadingSpinner, Select } from '@shared/components';
import { formatQuantity } from '@shared/utils/format';
import { Send, Sprout } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { Controller, useForm } from 'react-hook-form';
import { Link } from 'react-router-dom';
import { orderErrorMessage, useOrderMutation } from '../api/orders.api';
import { selectionMethods, shippingOptions, type OrderAction, type OrderDraft, type OrderScope, type SupplyOrder } from '../types';

interface Props {
  scope: OrderScope;
  order?: SupplyOrder;
  onClose: () => void;
  onSaved: (id: string) => void;
}

type Fields = Omit<OrderDraft, 'requestedQuantity' | 'bidDeadline' | 'deliveryDeadline'> & {
  requestedQuantity: string;
  bidDeadline: string;
  deliveryDeadline: string;
};

const secondary = 'min-h-11 rounded-md! border border-outline-strong bg-white! enabled:hover:bg-surface!';
const control = 'min-h-[46px]! rounded! border-outline-strong py-2.5!';
const choices = 'grid gap-[18px] sm:grid-cols-2';

// datetime-local has no zone. The buyer enters and reviews both deadlines in Vietnam time.
function localTime(value?: string | null) {
  return value ? new Date(Date.parse(value) + 7 * 3600_000).toISOString().slice(0, 16) : '';
}

function instant(value: string) {
  return new Date(value + '+07:00').toISOString();
}

function displayTime(value: string) {
  if (!value) return '—';
  const [date, time] = value.split('T');
  return `${time} • ${date.split('-').reverse().join('/')}`;
}

function Choice({ title, hint, ...input }: React.ComponentPropsWithRef<'input'> & { title: string; hint: string }) {
  return <label className="flex min-h-[86px] cursor-pointer items-start gap-3 rounded-md border border-outline-strong p-4 has-checked:border-link has-checked:bg-primary-container/35 has-checked:text-link">
    <input {...input} type="radio" className="mt-0.5 size-[18px] shrink-0 accent-link" />
    <span className="text-[15px] font-semibold">{title}
      <span className="mt-2 block text-[13px] font-normal text-on-surface-variant">{hint}</span>
    </span>
  </label>;
}

export function SupplyOrderForm({ scope, order, onClose, onSaved }: Props) {
  const switching = order?.status === 'OPEN_DIRECT';
  const products = useProducts(workspaceProducts(scope.companyId, scope.workspaceId), null, !switching);
  const units = useUnits(!switching);
  const mutation = useOrderMutation(scope);
  const [publishing, setPublishing] = useState(false);
  const attempt = useRef<{ body: string; key: string } | null>(null);
  const { control: dateControl, register, watch, handleSubmit, setError, formState: { errors } } = useForm<Fields>({
    defaultValues: {
      workspaceProductId: order?.workspaceProductId ?? '',
      requestedQuantity: order ? String(order.requestedQuantity) : '',
      selectionMethod: switching ? 'BIDDING' : order?.selectionMethod ?? 'BIDDING',
      shippingResponsibility: order?.shippingResponsibility ?? 'SUPPLIER_ARRANGED',
      bidDeadline: switching ? '' : localTime(order?.bidDeadline),
      deliveryDeadline: localTime(order?.deliveryDeadline),
    },
  });
  const values = watch();
  const bidding = values.selectionMethod === 'BIDDING';
  const available = products.data?.items.filter((item) => item.status === 'ACTIVE') ?? [];
  const product = available.find((item) => item.id === values.workspaceProductId);
  const unit = units.data?.find((item) => item.id === product?.unitId);
  const unitCode = switching ? order.productSnapshot.unitCode : unit?.code;
  const quantity = values.requestedQuantity.trim().replace(',', '.');
  const busy = mutation.isPending;
  const catalogError = !switching && (products.error || units.error);
  useEffect(() => {
    if (catalogError) useUiStore.getState().toastError(parseApiError(catalogError).status === 403
      ? 'Bạn không có quyền xem danh mục sản phẩm.' : 'Không tải được sản phẩm hoặc đơn vị tính.');
  }, [catalogError]);

  function save(fields: Fields, publish: boolean) {
    if (busy) return;
    const deliveryDeadline = fields.deliveryDeadline ? instant(fields.deliveryDeadline) : null;
    let action: OrderAction;
    if (switching) {
      action = { action: 'switch-to-bidding', id: order.id, payload: { bidDeadline: instant(fields.bidDeadline), deliveryDeadline } };
    } else {
      const payload: OrderDraft = {
        workspaceProductId: fields.workspaceProductId,
        requestedQuantity: Number(fields.requestedQuantity.replace(',', '.')),
        selectionMethod: fields.selectionMethod,
        shippingResponsibility: fields.shippingResponsibility,
        bidDeadline: fields.selectionMethod === 'BIDDING' ? instant(fields.bidDeadline) : null,
        deliveryDeadline,
      };
      if (order) action = { action: 'update', id: order.id, payload };
      else {
        const body = JSON.stringify(payload);
        if (attempt.current?.body !== body) attempt.current = { body, key: createIdempotencyKey('order') };
        action = { action: 'create', payload, attemptKey: attempt.current.key };
      }
    }

    const ui = useUiStore.getState();
    setPublishing(publish || switching);
    mutation.mutate(action, {
      onSuccess: (saved, _, session) => {
        if (session !== getSessionVersion()) return;
        if (!publish || switching) {
          ui.toastSuccess(switching ? 'Đã chuyển đơn sang đấu thầu.' : 'Đã lưu bản nháp.');
          onSaved(saved.id);
          return;
        }
        // A failed publish must lead back to the persisted draft, never a second create.
        mutation.mutate({ action: 'publish', id: saved.id }, {
          onSettled: (_, error) => {
            if (session !== getSessionVersion()) return;
            if (error) ui.toastError('Đã lưu bản nháp nhưng chưa xác nhận được phát hành.', orderErrorMessage(error));
            else ui.toastSuccess('Đã phát hành đơn cung cấp.');
            onSaved(saved.id);
          },
        });
      },
      onError: (error, _, session) => {
        if (session !== getSessionVersion()) return;
        const { status, fieldErrors } = parseApiError(error);
        if (status === 400) {
          const labels = { workspaceProductId: 'Chọn sản phẩm hợp lệ.', requestedQuantity: 'Kiểm tra lại số lượng.',
            bidDeadline: 'Kiểm tra hạn nhận báo giá.', deliveryDeadline: 'Kiểm tra hạn giao hàng.' };
          const invalid = (Object.keys(labels) as (keyof typeof labels)[]).filter((field) => fieldErrors[field]);
          invalid.forEach((field, i) => setError(field, { message: labels[field] }, { shouldFocus: i === 0 }));
          if (invalid.length) return;
        }
        ui.toastError(orderErrorMessage(error));
      },
    });
  }

  if (catalogError) return <div className="flex flex-wrap gap-3">
    <Button variant="secondary" onClick={onClose}>Quay lại</Button>
    <Button onClick={() => { void products.refetch(); void units.refetch(); }}>Tải lại danh mục</Button>
  </div>;
  if (!switching && (products.isPending || units.isPending)) return <LoadingSpinner label="Đang tải sản phẩm..." />;

  const title = switching ? 'Chuyển sang đấu thầu' : order ? 'Sửa bản nháp' : 'Tạo đơn cung cấp';
  const submitText = switching ? 'Chuyển sang đấu thầu' : bidding ? 'Đăng đơn đấu thầu' : 'Đăng đơn trực tiếp';
  const summary = [
    ['Hình thức', selectionMethods[values.selectionMethod]],
    ...(bidding ? [['Đóng thầu', displayTime(values.bidDeadline)]] : []),
    ['Giao trước', displayTime(values.deliveryDeadline)],
    ['Vận chuyển', shippingOptions[values.shippingResponsibility]],
  ];

  return <>
    <header className="mb-8 flex flex-wrap items-center justify-between gap-4">
      <div className="min-w-0">
        <h1 className="text-3xl font-bold">{title}</h1>
        <p className="mt-3 text-[15px] wrap-anywhere text-on-surface-variant">
          {order ? `Đơn ${order.code}` : 'Chọn sản phẩm, hình thức tìm nhà cung cấp và thời hạn giao hàng.'}
        </p>
      </div>
      <Button variant="secondary" className={`${secondary} sm:w-[114px]`} onClick={onClose} disabled={busy}>Hủy bỏ</Button>
    </header>
    <form noValidate onSubmit={handleSubmit((fields) => save(fields, false))}
      className="grid items-start gap-6 xl:grid-cols-[minmax(0,722fr)_minmax(320px,370fr)]">
      <fieldset disabled={busy} className="min-w-0 space-y-8 rounded-md border border-outline-variant bg-white p-4 sm:p-7">
        {!switching && <section>
          <h2 className="mb-6 text-[19px] font-semibold">Thông tin đơn hàng</h2>
          <div className="grid gap-[18px] sm:grid-cols-[minmax(0,414fr)_minmax(160px,234fr)]">
            <Select required label="Sản phẩm" className={control} placeholder="Chọn sản phẩm"
              options={available.map((item) => ({ value: item.id, label: `${item.name} • ${item.code}` }))}
              {...register('workspaceProductId', {
                deps: 'requestedQuantity',
                validate: (id) => available.some((item) => item.id === id) || 'Chọn sản phẩm đang hoạt động.',
              })}
              error={errors.workspaceProductId?.message} />
            <div className="relative min-w-0">
              <Input label="Số lượng" required inputMode="decimal" placeholder="0" className={`${control} pr-16`}
                {...register('requestedQuantity', { validate: (value, data) => {
                  const amount = Number(value.replace(',', '.'));
                  if (!/^\d{1,15}([.,]\d{1,3})?$/.test(value.trim()) || amount <= 0)
                    return 'Nhập số lượng lớn hơn 0, tối đa 15 chữ số nguyên và 3 chữ số thập phân.';
                  const unitId = available.find((item) => item.id === data.workspaceProductId)?.unitId;
                  const selectedUnit = units.data?.find((item) => item.id === unitId);
                  if (selectedUnit && !selectedUnit.allowsFraction && !Number.isInteger(amount)) return 'Đơn vị này yêu cầu số nguyên.';
                  return true;
                } })} error={errors.requestedQuantity?.message} />
              <span className="pointer-events-none absolute top-[30px] right-px grid h-11 w-14 place-items-center border-l border-outline-variant text-sm text-on-surface-variant">{unitCode ?? '—'}</span>
            </div>
          </div>
          {!available.length ? <p className="mt-3 text-sm">Chưa có sản phẩm đang hoạt động. <Link className="text-link underline"
            to={`/workspaces/${scope.workspaceId}/products`}>Mở danh mục sản phẩm</Link></p> :
            order && !product && <p className="mt-3 text-sm">Sản phẩm cũ không còn khả dụng. Vui lòng chọn sản phẩm khác.</p>}
        </section>}
        <section className={switching ? '' : 'border-t border-outline-variant pt-6'}>
          {switching ? <h2 className="text-lg font-semibold">Thời hạn đấu thầu và giao hàng</h2> : <fieldset>
            <legend className="mb-5 text-lg font-semibold">Hình thức chọn nhà cung cấp</legend>
            <div className={choices}>
              <Choice title="Đấu thầu" hint="So sánh báo giá từ nhiều đối tác." value="BIDDING" {...register('selectionMethod')} />
              <Choice title="Mời trực tiếp" hint="Gửi đề nghị cho một nhà cung cấp." value="DIRECT" {...register('selectionMethod')} />
            </div>
          </fieldset>}
          <div className={`mt-6 ${choices}`}>
            {bidding && <Controller name={'bidDeadline'} control={dateControl} rules={{ deps: 'deliveryDeadline', validate: (value) =>
                !!value && Date.parse(instant(value)) > Date.now() || 'Chọn hạn nhận báo giá trong tương lai.' }} render={({ field }) => <DateTimePicker {...field} required label="Hạn nhận báo giá" className={control} error={errors.bidDeadline?.message} />} />}
            <Controller name={'deliveryDeadline'} control={dateControl} rules={{ validate: (value, data) => {
                if (!value) return !order?.deliveryDeadline || 'Đơn đã có hạn giao hàng. Hãy chọn thời hạn mới.';
                if (Date.parse(instant(value)) <= Date.now()) return 'Chọn hạn giao hàng trong tương lai.';
                if (data.selectionMethod === 'BIDDING' && data.bidDeadline && value <= data.bidDeadline) return 'Hạn giao hàng phải sau hạn nhận báo giá.';
                return true;
              } }} render={({ field }) => <DateTimePicker {...field} label="Hạn giao hàng" className={control} required={!!order?.deliveryDeadline} error={errors.deliveryDeadline?.message} />} />
          </div>
          <p className="mt-3 text-[13px] text-on-surface-variant">Giờ Việt Nam (GMT+7)</p>
        </section>
        {!switching && <div className="border-t border-outline-variant pt-6 sm:pb-7">
          <fieldset>
            <legend className="mb-5 text-lg font-semibold">Bên phụ trách vận chuyển</legend>
            <div className={choices}>
              <Choice title="Nhà cung cấp lo vận chuyển" hint="Bên bán tổ chức chuyến giao hàng (tự chở hoặc thuê nhà xe thứ 3)." value="SUPPLIER_ARRANGED" {...register('shippingResponsibility')} />
              <Choice title="Bên mua lo vận chuyển" hint="Bên mua tổ chức chuyến lấy hàng (tự chở hoặc thuê nhà xe thứ 3)." value="BUYER_PICKUP" {...register('shippingResponsibility')} />
            </div>
          </fieldset>
        </div>}
      </fieldset>
      <aside className="min-w-0 rounded-md border border-outline-variant bg-white p-4 sm:p-6">
        <h2 className="border-b border-outline-variant pb-5 text-[19px] font-semibold">Tóm tắt đơn</h2>
        <div className="mt-6 flex items-center gap-3.5">
          <span className="grid size-12 shrink-0 place-items-center rounded-md bg-primary-container text-link"><Sprout aria-hidden="true" /></span>
          <div className="min-w-0 wrap-anywhere">
            <strong className="font-semibold">{switching ? order.productSnapshot.name : product?.name ?? 'Chưa chọn sản phẩm'}</strong>
            <p className="mt-1 text-sm text-on-surface-variant">{formatQuantity(quantity, unitCode)}</p>
          </div>
        </div>
        <dl className="my-8 space-y-5 text-sm">
          {summary.map(([label, value]) => <div key={label} className="flex justify-between gap-3">
            <dt className="text-on-surface-variant">{label}</dt><dd className="text-right font-medium">{value}</dd>
          </div>)}
        </dl>
        <div className="space-y-3 border-t border-outline-variant pt-6">
          <Button type="button" className="min-h-11 w-full" disabled={busy || (!switching && !available.length)}
            loading={busy && publishing} onClick={handleSubmit((fields) => save(fields, true))}>
            <Send size={17} aria-hidden="true" />{submitText}
          </Button>
          {!switching && <>
            <Button type="submit" variant="secondary" className={`${secondary} w-full`} disabled={busy || !available.length}
              loading={busy && !publishing}>Lưu bản nháp</Button>
            <p className="mt-4 text-center text-[13px] text-on-surface-variant">Bạn có thể chỉnh sửa đơn khi còn ở bản nháp.</p>
          </>}
        </div>
      </aside>
    </form>
  </>;
}
