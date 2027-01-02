import { useEffect, useId, useRef, useState } from 'react';
import { useForm } from 'react-hook-form';
import { useProductionCycles } from '@features/production';
import { useCertificates } from '@features/certifications';
import { getSessionVersion } from '@core/api/tokens';
import { parseApiError } from '@core/api/problem';
import { useUiStore } from '@core/ui/ui.store';
import { Button, Input, LoadingSpinner, Select } from '@shared/components';
import { formatDate } from '@shared/utils/format';
import { batchError, useSaveBatch } from '../api/batches.api';
import type { BatchView } from '../types';

export function BatchPreparationForm({ companyId, batch, unit, onBusyChange, onDirtyChange, disabled = false, readOnly = false }: {
  companyId: string; batch: BatchView; unit?: { code: string; allowsFraction: boolean }; onBusyChange: (busy: boolean) => void;
  onDirtyChange?: (dirty: boolean) => void; disabled?: boolean; readOnly?: boolean;
}) {
  const cycles = useProductionCycles(companyId);
  const certificates = useCertificates(companyId);
  const mutation = useSaveBatch(companyId, batch.id);
  const [saving, setSaving] = useState(false);
  const mounted = useRef(true);
  const id = useId();
  useEffect(() => { mounted.current = true; return () => { mounted.current = false; }; }, []);
  useEffect(() => { onBusyChange(saving); return () => onBusyChange(false); }, [saving, onBusyChange]);
  const canPrepare = batch.status === 'PREPARING';
  const canCertificates = canPrepare || batch.status === 'READY';
  const { register, watch, handleSubmit, setError, formState: { errors } } = useForm({
    defaultValues: { cycle: batch.productionCycleId ?? '', quantity: batch.preparedQuantity == null ? '' : String(batch.preparedQuantity),
      certificates: [...batch.certificateRevisionIds] },
  });
  const values = watch();
  const currentCertificates = [...(values.certificates ?? [])].sort().join(',');
  const savedCertificates = [...batch.certificateRevisionIds].sort().join(',');
  const dirty = (values.cycle ?? '') !== (batch.productionCycleId ?? '')
    || ((values.quantity ?? '').trim() === '' ? batch.preparedQuantity != null : Number(values.quantity.replace(',', '.')) !== batch.preparedQuantity)
    || currentCertificates !== savedCertificates;
  useEffect(() => {
    onDirtyChange?.(dirty);
    return () => onDirtyChange?.(false);
  }, [dirty, onDirtyChange]);
  const eligibleCycles = (cycles.data ?? []).filter((c) => c.supplierProductId === batch.supplierProductId && c.status !== 'CANCELLED');
  const cycleOptions = eligibleCycles.map((c) => ({ value: c.id, label: c.name + (c.status === 'COMPLETED' ? ' • Đã hoàn tất' : '') }));
  if (batch.productionCycleId && !cycleOptions.some((c) => c.value === batch.productionCycleId)) {
    const old = cycles.data?.find((c) => c.id === batch.productionCycleId);
    cycleOptions.push({ value: batch.productionCycleId, label: (old?.name ?? batch.productionCycleId) + ' • Không còn khả dụng' });
  }
  const eligibleCertificates = (certificates.data ?? []).filter((c) => c.scope === 'SUPPLY' && c.status === 'ACTIVE' && c.currentlyValid
    && c.publishedRevision?.published && c.publishedRevision.reviewStatus === 'APPROVED').map((c) => c.publishedRevision!);
  const eligibleIds = new Set(eligibleCertificates.map((c) => c.id));
  const unavailable = batch.certificateRevisionIds.filter((v) => !eligibleIds.has(v));
  const error = cycles.error || certificates.error;
  useEffect(() => {
    if (error) useUiStore.getState().toastError(parseApiError(error).status === 403
      ? 'Bạn không có quyền xem chu kỳ sản xuất hoặc chứng nhận.' : 'Không tải được chu kỳ sản xuất hoặc chứng nhận.');
  }, [error]);
  const sorted = (ids: string[]) => [...ids].sort().join(',');
  return <form noValidate className="space-y-7" onSubmit={handleSubmit(async (data) => {
    if (saving || disabled) return;
    const certChanged = sorted(data.certificates) !== sorted(batch.certificateRevisionIds);
    const quantity = (data.quantity ?? '').trim().replace(',', '.');
    const prepChanged = canPrepare && ((data.cycle && data.cycle !== batch.productionCycleId)
      || quantity && Number(quantity) !== batch.preparedQuantity);
    if (!prepChanged && !certChanged) { useUiStore.getState().toastInfo('Thông tin lô chưa thay đổi.'); return; }
    if (certChanged && (!canCertificates || !certificates.isSuccess || data.certificates.length > 50
      || data.certificates.some((v) => !eligibleIds.has(v)))) {
      setError('certificates', { message: 'Chọn tối đa 50 bản chứng nhận hợp lệ. Bỏ chọn những bản không còn khả dụng.' });
      return;
    }
    const session = getSessionVersion();
    setSaving(true);
    let prepared = false;
    try {
      if (prepChanged) {
        await mutation.mutateAsync({ action: 'preparation', payload: {
          ...(data.cycle && data.cycle !== batch.productionCycleId ? { productionCycleId: data.cycle } : {}),
          ...(quantity && Number(quantity) !== batch.preparedQuantity ? { preparedQuantity: Number(quantity) } : {}),
        } });
        prepared = true;
      }
      if (session !== getSessionVersion() || !mounted.current) return;
      if (certChanged) await mutation.mutateAsync({ action: 'certificates', payload: { certificateRevisionIds: data.certificates } });
      if (session === getSessionVersion() && mounted.current) useUiStore.getState().toastSuccess('Đã lưu thông tin chuẩn bị lô.');
    } catch (error) {
      if (session !== getSessionVersion() || !mounted.current) return;
      const problem = parseApiError(error);
      if (problem.status === 400) {
        const fields = { productionCycleId: 'cycle', preparedQuantity: 'quantity', certificateRevisionIds: 'certificates' } as const;
        let first = true;
        for (const [key, field] of Object.entries(fields)) if (problem.fieldErrors[key]) {
          setError(field, { message: 'Kiểm tra lại giá trị này.' }, { shouldFocus: first }); first = false;
        }
        if (!first) return;
      }
      if (prepared) useUiStore.getState().toastWarning('Đã lưu chu kỳ và số lượng. Phần chứng nhận chưa lưu thành công.', batchError(error));
      else useUiStore.getState().toastError(batchError(error));
    } finally {
      if (session === getSessionVersion() && mounted.current) setSaving(false);
    }
  })}>
    <fieldset disabled={saving || disabled || readOnly || !canPrepare} className="grid min-w-0 gap-5 sm:grid-cols-2">
      <Select label="Chu kỳ sản xuất" placeholder="Chưa gắn chu kỳ" options={cycleOptions} disabled={saving || disabled || readOnly || !canPrepare || !cycles.isSuccess}
        {...register('cycle', { validate: (v) => {
          if (!canPrepare) return true;
          if (!v) return !batch.productionCycleId || 'Không thể xóa chu kỳ đã gắn. Hãy chọn chu kỳ khác.';
          return v === batch.productionCycleId || eligibleCycles.some((c) => c.id === v) || 'Chọn chu kỳ của đúng sản phẩm, chưa bị hủy.';
        } })} error={errors.cycle?.message} />
      <Input label={'Số lượng chuẩn bị' + (unit ? ' (' + unit.code + ')' : '')} inputMode="decimal"
        {...register('quantity', { validate: (v) => {
          if (!canPrepare) return true;
          const text = v.trim();
          if (!text) return batch.preparedQuantity == null || 'Không thể xóa số lượng đã lưu.';
          if (!/^\d{1,15}([.,]\d{1,3})?$/.test(text) || Number(text.replace(',', '.')) < 0.001)
            return 'Nhập số lượng từ 0,001, tối đa 15 chữ số nguyên và 3 chữ số thập phân.';
          if (!unit) return 'Chưa tải được đơn vị tính. Vui lòng thử lại.';
          return unit.allowsFraction || Number.isInteger(Number(text.replace(',', '.'))) || 'Đơn vị này yêu cầu số lượng nguyên.';
        } })} error={errors.quantity?.message} />
    </fieldset>
    {cycles.isPending && <LoadingSpinner label="Đang tải chu kỳ..." />}
    {cycles.isError && <Button variant="secondary" onClick={() => void cycles.refetch()}>Tải lại chu kỳ</Button>}
    {!canPrepare && <p className="text-sm text-on-surface-variant">Chu kỳ và số lượng chỉ được chỉnh sửa khi lô ở trạng thái Chuẩn bị.</p>}
    <fieldset disabled={saving || disabled || readOnly || !canCertificates || !certificates.isSuccess} className="min-w-0 space-y-3"
      aria-describedby={errors.certificates ? id + '-certificates-error' : undefined}>
      <legend className="mb-3 text-lg font-semibold">Chứng nhận của lô</legend>
      <p className="text-sm text-on-surface-variant">Chỉ chọn chứng nhận Cung cấp / Sản xuất đã công bố, phê duyệt và còn hiệu lực. Tối đa 50 chứng nhận.</p>
      {eligibleCertificates.map((r) => <label key={r.id} className="flex cursor-pointer items-start gap-3 rounded-md border border-outline-variant p-3">
        <input type="checkbox" value={r.id} {...register('certificates')} className="mt-1 size-4 shrink-0 accent-link" />
        <span className="min-w-0 text-sm wrap-anywhere"><strong>{r.name}</strong> • {r.number ?? 'Chưa có số'} • phiên bản {String(r.revisionNumber).padStart(2, '0')}
          <span className="mt-1 block text-on-surface-variant">{r.issuer} • {formatDate(r.validFrom)} – {r.validUntil ? formatDate(r.validUntil) : 'Không giới hạn'}</span></span>
      </label>)}
      {certificates.isSuccess && unavailable.map((revisionId) => <label key={revisionId} className="flex items-start gap-3 rounded-md border border-outline-variant p-3 text-sm">
        <input type="checkbox" value={revisionId} {...register('certificates')} className="mt-1 size-4 shrink-0 accent-link" />
        <span className="min-w-0 wrap-anywhere">Phiên bản {revisionId}<span className="mt-1 block text-on-surface-variant">Đã gắn trước đây, hiện không có trong danh sách hợp lệ. Có thể bỏ chọn để gỡ.</span></span>
      </label>)}
      {certificates.isSuccess && !eligibleCertificates.length && !unavailable.length && <p className="text-sm text-on-surface-variant">Chưa có chứng nhận hợp lệ để gắn vào lô.</p>}
    </fieldset>
    {errors.certificates && <p id={id + '-certificates-error'} role="alert" className="text-sm text-error">{errors.certificates.message}</p>}
    {certificates.isPending && <LoadingSpinner label="Đang tải chứng nhận..." />}
    {certificates.isError && <Button variant="secondary" onClick={() => void certificates.refetch()}>Tải lại chứng nhận</Button>}
    {certificates.isError && batch.certificateRevisionIds.length > 0 && <p className="text-sm wrap-anywhere text-on-surface-variant">
      Các phiên bản đã gắn vào lô vẫn được giữ nguyên. Mã phiên bản {batch.certificateRevisionIds.join(', ')}
    </p>}
    {readOnly ? <p className="text-sm text-on-surface-variant">Bạn chỉ có quyền xem thông tin lô.</p>
      : !canCertificates && <p className="text-sm text-on-surface-variant">Lô này chỉ được xem thông tin.</p>}
    {canCertificates && !readOnly && <footer className="flex justify-end border-t border-outline-variant pt-5">
      <Button type="submit" loading={saving} disabled={saving || disabled}>Lưu chuẩn bị lô</Button>
    </footer>}
  </form>;
}

