import { parseApiError } from '@core/api/problem';
import { getSessionVersion } from '@core/api/tokens';
import { useUiStore } from '@core/ui/ui.store';
import { Button, ConfirmModal, DatePicker, Input, Select, type SelectOption } from '@shared/components';
import { useEffect, useId, useRef, useState } from 'react';
import { Controller, useForm } from 'react-hook-form';
import { useSaveCycle } from '../api/production.api';
import { cycleStatuses, productionTypes, type CycleView } from '../types';

type Values = Omit<CycleView, 'id' | 'version' | 'locationId' | 'expectedEndOn' | 'endedOn'> & {
  locationId: string;
  expectedEndOn: string;
  endedOn: string;
};

interface Props {
  companyId: string;
  companyName: string;
  products: SelectOption[];
  locations: SelectOption[];
  cycle?: CycleView;
  onClose: () => void;
  onSaved: (cycle: CycleView) => void;
  onConflict: () => void;
}

const fieldMessages = {
  name: 'Vui lòng kiểm tra tên chu kỳ.',
  productionType: 'Loại sản xuất không hợp lệ.',
  supplierProductId: 'Vui lòng chọn lại sản phẩm.',
  locationId: 'Vui lòng chọn lại địa điểm.',
  startedOn: 'Ngày bắt đầu không hợp lệ.',
  expectedEndOn: 'Ngày dự kiến kết thúc không hợp lệ.',
  endedOn: 'Ngày kết thúc thực tế không hợp lệ.',
  status: 'Trạng thái không hợp lệ.',
};

export function CycleForm({ companyId, companyName, products, locations, cycle, onClose, onSaved, onConflict }: Props) {
  const dialog = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  const save = useSaveCycle(companyId);
  const [confirmation, setConfirmation] = useState<Values | null>(null);
  const { control, register, handleSubmit, watch, setError, formState: { errors } } = useForm<Values>({
    defaultValues: {
      name: cycle?.name ?? '', productionType: cycle?.productionType ?? 'CROP',
      supplierProductId: cycle?.supplierProductId ?? '', locationId: cycle?.locationId ?? '',
      startedOn: cycle?.startedOn ?? '', expectedEndOn: cycle?.expectedEndOn ?? '',
      endedOn: cycle?.endedOn ?? '', status: cycle?.status ?? 'ACTIVE',
    },
  });
  const start = cycle?.startedOn ?? watch('startedOn');
  const afterStart = (date: string) => !date || !start || date >= start || 'Ngày kết thúc không được trước ngày bắt đầu.';
  const canCreate = products.some((item) => !item.disabled);
  const locationOptions = locations.filter((item) => !item.disabled || item.value === cycle?.locationId);
  if (!cycle?.locationId) locationOptions.unshift({ value: '', label: 'Chọn vùng sản xuất' });

  useEffect(() => {
    const element = dialog.current!;
    const previous = document.activeElement;
    if (!element.open) element.showModal();
    return () => {
      if (element.open) element.close();
      if (previous instanceof HTMLElement && previous.isConnected) previous.focus({ preventScroll: true });
    };
  }, []);

  async function submit(values: Values) {
    if (save.isPending) return;
    const version = getSessionVersion();
    const { name, supplierProductId, productionType, startedOn, locationId, expectedEndOn, endedOn, status } = values;
    try {
      const saved = await save.mutateAsync(cycle ? {
        id: cycle.id,
        payload: {
          name, status, version: cycle.version, expectedEndOn: expectedEndOn || undefined, endedOn: endedOn || undefined,
          locationId: locationId && locationId !== cycle.locationId ? locationId : undefined,
        },
      } : {
        payload: { name, supplierProductId, productionType, startedOn, locationId: locationId || undefined, expectedEndOn: expectedEndOn || undefined },
      });
      if (version !== getSessionVersion()) return;
      useUiStore.getState().toastSuccess(cycle ? 'Đã cập nhật chu kỳ sản xuất.' : 'Đã tạo chu kỳ sản xuất.');
      onSaved(saved);
    } catch (error) {
      if (version !== getSessionVersion()) return;
      setConfirmation(null);
      const problem = parseApiError(error);
      const { status, detail } = problem;
      if (status === 400) {
        const fields = (Object.keys(fieldMessages) as (keyof Values)[]).filter((key) => problem.fieldErrors[key]);
        fields.forEach((key, index) => setError(key, { message: fieldMessages[key] }, { shouldFocus: index === 0 }));
        if (fields.length) return;
      }
      const linked = status === 409 && detail.includes('non-cancelled batch');
      useUiStore.getState().toastError(
        status === 403 ? 'Bạn không có quyền quản lý chu kỳ sản xuất.'
          : status === 404 ? 'Không tìm thấy chu kỳ, sản phẩm hoặc địa điểm đã chọn.'
          : linked ? 'Không thể hủy chu kỳ vì còn lô hàng chưa hủy.'
          : status === 409 && detail.includes('Closed cycle') ? 'Chu kỳ đã đóng và không thể chỉnh sửa.'
          : status === 409 ? 'Chu kỳ đã thay đổi. Vui lòng kiểm tra dữ liệu mới trước khi chỉnh sửa lại.'
          : status === 422 ? 'Vui lòng kiểm tra thời gian và trạng thái của sản phẩm, địa điểm.'
          : status === 429 ? 'Bạn thao tác quá nhanh. Vui lòng thử lại sau.'
          : 'Không lưu được chu kỳ sản xuất. Vui lòng thử lại.',
      );
      if ((status === 409 && !linked) || status === 404) onConflict();
    }
  }

  return <>
    <dialog ref={dialog} aria-labelledby={titleId}
      onCancel={(event) => { event.preventDefault(); if (!save.isPending) onClose(); }}
      onClick={(event) => {
        if (event.target !== event.currentTarget || save.isPending) return;
        const rect = event.currentTarget.getBoundingClientRect();
        if (event.clientX < rect.left || event.clientX > rect.right || event.clientY < rect.top || event.clientY > rect.bottom) onClose();
      }}
      className="m-auto max-h-[calc(100dvh-2rem)] w-[min(740px,calc(100%-2rem))] max-w-none overflow-y-auto rounded-md border border-outline-variant bg-white text-on-surface backdrop:bg-on-surface/35">
      <form noValidate onSubmit={handleSubmit((values) => {
        if (cycle && values.status !== 'ACTIVE') setConfirmation(values);
        else void submit(values);
      })}>
        <header className="border-b border-outline-variant p-5 sm:px-8 sm:py-7">
          <h2 id={titleId} className="text-2xl font-bold">{cycle ? 'Chỉnh sửa chu kỳ' : 'Tạo chu kỳ sản xuất'}</h2>
          <p className="mt-3 text-sm wrap-anywhere text-on-surface-variant">{companyName}</p>
        </header>
        <fieldset disabled={save.isPending} className="grid min-w-0 gap-5 p-5 sm:gap-7 sm:p-8">
          <Input label="Tên chu kỳ" required placeholder="Nhập tên chu kỳ sản xuất" error={errors.name?.message}
            {...register('name', { setValueAs: (s: string) => s.trim(), required: 'Vui lòng nhập tên chu kỳ.',
              maxLength: { value: 200, message: 'Tên chu kỳ tối đa 200 ký tự.' } })} />
          <Select label="Sản phẩm cung cấp" required placeholder="Chọn sản phẩm của công ty"
            options={products.filter((item) => !item.disabled || item.value === cycle?.supplierProductId)}
            disabled={!!cycle || !canCreate} error={errors.supplierProductId?.message}
            hint={!cycle && !canCreate ? 'Bạn cần có sản phẩm cung cấp đang hoạt động để tạo chu kỳ.' : undefined}
            {...register('supplierProductId', { required: 'Vui lòng chọn sản phẩm cung cấp.' })} />
          <div className="grid gap-5 sm:grid-cols-2">
            <Select label="Loại sản xuất" required placeholder="" disabled={!!cycle} error={errors.productionType?.message}
              options={Object.entries(productionTypes).map(([value, label]) => ({ value, label }))}
              {...register('productionType', { required: 'Vui lòng chọn loại sản xuất.' })} />
            <Select label="Địa điểm" placeholder="" options={locationOptions}
              error={errors.locationId?.message} {...register('locationId')} />
            <Controller name={'startedOn'} control={control} rules={{ required: 'Vui lòng chọn ngày bắt đầu.', deps: cycle ? ['expectedEndOn', 'endedOn'] : ['expectedEndOn'] }} render={({ field }) => <DatePicker {...field} label="Ngày bắt đầu" required disabled={!!cycle} error={errors.startedOn?.message} />} />
            <Controller name={'expectedEndOn'} control={control} rules={{ validate: afterStart,
                required: cycle?.expectedEndOn ? 'Chỉ có thể đổi ngày dự kiến đã lưu.' : false }} render={({ field }) => <DatePicker {...field} label="Dự kiến kết thúc" min={start} error={errors.expectedEndOn?.message} />} />
            {cycle && <>
              <Controller name={'endedOn'} control={control} rules={{ validate: afterStart, required: cycle.endedOn ? 'Chỉ có thể đổi ngày kết thúc đã lưu.' : false }} render={({ field }) => <DatePicker {...field} label="Kết thúc thực tế" min={start} error={errors.endedOn?.message} />} />
              <Select label="Trạng thái" placeholder="" error={errors.status?.message}
                options={Object.entries(cycleStatuses).map(([value, label]) => ({ value, label }))}
                {...register('status')} />
            </>}
          </div>
          <div className="rounded-md bg-primary-container/50 p-4 text-sm text-link">
            <p>{cycle ? 'Sau khi hoàn tất hoặc hủy, bạn không thể chỉnh sửa chu kỳ.' : 'Sau khi tạo, bạn có thể xem chi tiết và cập nhật tiến độ chu kỳ.'}</p>
            <p className="mt-1 text-[13px] text-on-surface-variant">Các trường có dấu * là bắt buộc.</p>
          </div>
        </fieldset>
        <footer className="flex flex-wrap justify-between gap-3 border-t border-outline-variant p-5 sm:px-8 sm:py-7">
          <Button variant="secondary" disabled={save.isPending} onClick={onClose}
            className="min-h-11 rounded-md! border border-outline-variant bg-white! enabled:hover:bg-surface! sm:w-[130px]">Hủy</Button>
          <Button type="submit" disabled={!cycle && !canCreate} loading={save.isPending} className="min-h-11 sm:w-59">
            {cycle ? 'Lưu thay đổi' : 'Tạo chu kỳ'}
          </Button>
        </footer>
      </form>
    </dialog>
    {confirmation && <ConfirmModal isOpen title={confirmation.status === 'CANCELLED' ? 'Hủy chu kỳ?' : 'Hoàn tất chu kỳ?'}
      description="Sau khi xác nhận, bạn không thể chỉnh sửa chu kỳ này hoặc ghi thêm nhật ký."
      confirmLabel={confirmation.status === 'CANCELLED' ? 'Hủy chu kỳ' : 'Hoàn tất'} cancelLabel="Quay lại"
      variant={confirmation.status === 'CANCELLED' ? 'danger' : 'primary'} isPending={save.isPending}
      onClose={() => setConfirmation(null)} onConfirm={() => void submit(confirmation)} />}
  </>;
}
