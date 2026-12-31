import { useEffect, useId, useRef, type ReactNode } from 'react';
import { useForm } from 'react-hook-form';
import { createIdempotencyKey } from '@core/api/idempotency';
import { getSessionVersion } from '@core/api/tokens';
import { parseApiError } from '@core/api/problem';
import { useUiStore } from '@core/ui/ui.store';
import { Button, Select } from '@shared/components';
import { tripError, useTripCommand, useTripError } from '../api/trips.api';
import { useTripPickupOptions } from '../api/planning.api';
import type { TripCreateInput, TripScope, TripView } from '../types';

export const isUuid = (v: string) => /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(v.trim());
export function TripDialog({ title, busy = false, onClose, children }: { title: string; busy?: boolean; onClose: () => void; children: ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null), id = useId();
  useEffect(() => {
    const el = ref.current, previous = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    if (el && !el.open) el.showModal();
    return () => { if (el?.open) el.close(); if (previous?.isConnected) previous.focus(); };
  }, []);
  return <dialog ref={ref} aria-labelledby={id} aria-busy={busy}
    className="m-auto max-h-[calc(100svh-2rem)] w-[calc(100%-2rem)] max-w-[950px] overflow-y-auto rounded-md border border-outline-variant bg-white p-0 text-on-surface shadow-2xl backdrop:bg-inverse-surface/40"
    onCancel={(e) => { if (e.target !== e.currentTarget) return; e.preventDefault(); if (!busy) onClose(); }}
    onClick={(e) => { if (busy || e.target !== e.currentTarget) return; const r = e.currentTarget.getBoundingClientRect();
      if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom) onClose(); }}>
    <h2 id={id} className="border-b border-outline-variant p-5 text-2xl font-bold wrap-anywhere">{title}</h2>{children}
  </dialog>;
}
export function TripForm({ scope, onClose, onCreated }: { scope: TripScope; onClose: () => void; onCreated: (trip: TripView) => void }) {
  const options = useTripPickupOptions(scope);
  useTripError(options.error);
  const mutation = useTripCommand<TripView>(scope), attempt = useRef<{ body: string; key: string } | null>(null);
  const { register, watch, handleSubmit, setError, setValue, formState: { errors } } = useForm({
    defaultValues: { supplier: '', location: '' },
  });
  const supplier = watch('supplier'), location = watch('location');
  const selected = options.data?.find((o) => o.companyId === supplier);
  useEffect(() => {
    if (supplier || !options.data) return;
    const preferred = options.data.find((o) => o.companyId === scope.companyId) ?? (options.data.length === 1 ? options.data[0] : undefined);
    if (preferred) setValue('supplier', preferred.companyId);
  }, [options.data, scope.companyId, supplier, setValue]);
  return <TripDialog title="Tạo chuyến giao hàng" busy={mutation.isPending} onClose={onClose}>
    <form noValidate onSubmit={handleSubmit((v) => {
      if (mutation.isPending || !options.isSuccess) return;
      const payload: TripCreateInput = { pickupSupplierCompanyId: v.supplier.trim(), pickupLocationId: v.location.trim() };
      const body = JSON.stringify(payload); if (attempt.current?.body !== body) attempt.current = { body, key: createIdempotencyKey('trip') };
      mutation.mutate({ payload, attemptKey: attempt.current.key, successMessage: 'Đã tạo chuyến. Bạn có thể xếp lô vào từng điểm giao.' }, {
        onSuccess: (trip, _, session) => { if (session === getSessionVersion()) onCreated(trip); },
        onError: (error, _, session) => {
          if (session !== getSessionVersion()) return;
          const p = parseApiError(error);
          const fields = { pickupSupplierCompanyId: 'supplier', pickupLocationId: 'location' } as const;
          if (p.status === 400) { let first = true; for (const [key, field] of Object.entries(fields)) if (p.fieldErrors[key]) {
            setError(field, { message: 'Kiểm tra lại giá trị này.' }, { shouldFocus: first }); first = false; } if (!first) return; }
          useUiStore.getState().toastError(p.status === 422 ? 'Kiểm tra công ty cung cấp và kho lấy hàng.' : tripError(error));
        },
      });
    })}>
      <fieldset disabled={mutation.isPending || !options.isSuccess} className="space-y-5 p-5">
        <Select label="Nhà cung cấp lấy hàng" required placeholder="Chọn nhà cung cấp" value={supplier ?? ''} options={(options.data ?? []).map((o) => ({ value: o.companyId, label: o.companyName }))}
          {...register('supplier', { validate: (v) => options.data?.some((o) => o.companyId === v) || 'Chọn nhà cung cấp hợp lệ.', onChange: () => setValue('location', '') })} error={errors.supplier?.message} />
        <Select label="Điểm lấy hàng" required placeholder="Chọn kho lấy" value={location ?? ''} options={(selected?.locations ?? []).map((l) => ({ value: l.id, label: l.name + ' • ' + l.address }))}
          {...register('location', { validate: (v) => selected?.locations.some((l) => l.id === v) || 'Chọn kho lấy của nhà cung cấp này.' })} error={errors.location?.message} />
        {options.isSuccess && selected && !selected.locations.length && <p className="text-sm text-on-surface-variant">Nhà cung cấp chưa có địa điểm đang hoạt động.</p>}
        {options.isSuccess && !options.data.length && <p className="text-sm text-on-surface-variant">Chưa có nhà cung cấp đủ điều kiện tổ chức chuyến.</p>}
        <p className="rounded-md bg-primary-container p-3 text-sm">Bước tiếp theo là thêm điểm giao và xếp lô vào chuyến.</p>
      </fieldset>
      {options.isPending && <p className="px-5 pb-5 text-sm text-on-surface-variant">Đang tải nhà cung cấp và địa điểm...</p>}
      {options.isError && <div className="px-5 pb-5"><p className="mb-3 text-sm text-on-surface-variant">Chưa tải được dữ liệu tổ chức chuyến.</p>{parseApiError(options.error).status !== 403 && <Button variant="secondary" onClick={() => void options.refetch()}>Tải lại địa điểm</Button>}</div>}
      <footer className="flex flex-wrap justify-between gap-3 border-t border-outline-variant p-5">
        <Button variant="secondary" disabled={mutation.isPending} onClick={onClose}>Hủy</Button><Button type="submit" disabled={!options.isSuccess} loading={mutation.isPending}>Tạo chuyến và xếp lô</Button>
      </footer>
    </form>
  </TripDialog>;
}

