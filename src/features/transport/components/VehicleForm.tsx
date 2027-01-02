import { useEffect, useId, useRef, useState } from 'react';
import { useForm } from 'react-hook-form';
import { getSessionVersion } from '@core/api/tokens';
import { parseApiError } from '@core/api/problem';
import { uploadCompanyFile } from '@core/api/upload';
import { useUiStore } from '@core/ui/ui.store';
import { Button, ImageUploadField, Input, Select } from '@shared/components';
import { useSaveVehicle, vehicleError } from '../api/vehicles.api';
import { vehicleStatuses, type VehicleChange, type VehicleView } from '../types';

export function VehicleForm({ companyId, vehicle, readOnly, onClose, onSaved, onForbidden }: {
  companyId: string; vehicle?: VehicleView; readOnly: boolean; onClose: () => void; onSaved: () => void; onForbidden: () => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  const mutation = useSaveVehicle(companyId);
  const [imageFileId, setImageFileId] = useState<string | null>(vehicle?.imageFileId ?? null);
  const [imagePreviewUrl, setImagePreviewUrl] = useState<string | null>(vehicle?.imageUrl ?? null);
  const [clearImage, setClearImage] = useState(false);
  const [uploadingImage, setUploadingImage] = useState(false);
  const busy = mutation.isPending || uploadingImage;
  const title = readOnly ? 'Chi tiết phương tiện' : vehicle ? 'Chỉnh sửa phương tiện' : 'Thêm phương tiện';
  const { register, handleSubmit, setError, formState: { errors } } = useForm({
    defaultValues: { plateNumber: vehicle?.plateNumber ?? '', capacityKg: vehicle?.capacityKg == null ? '' : String(vehicle.capacityKg),
      status: vehicle?.status ?? 'ACTIVE' },
  });
  useEffect(() => {
    const el = dialog.current;
    const previous = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    if (el && !el.open) el.showModal();
    return () => { if (el?.open) el.close(); if (previous?.isConnected) previous.focus(); };
  }, []);

  return <dialog ref={dialog} aria-labelledby={titleId} aria-busy={busy}
    className="m-auto max-h-[calc(100svh-2rem)] w-[calc(100%-2rem)] max-w-[640px] overflow-y-auto rounded-md border border-outline-variant bg-white p-0 text-on-surface shadow-2xl backdrop:bg-inverse-surface/40"
    onCancel={(e) => { e.preventDefault(); if (!busy) onClose(); }} onClick={(e) => {
      if (busy || e.currentTarget !== e.target) return;
      const rect = e.currentTarget.getBoundingClientRect();
      if (e.clientX < rect.left || e.clientX > rect.right || e.clientY < rect.top || e.clientY > rect.bottom) onClose();
    }}>
    <header className="border-b border-outline-variant p-5 sm:p-8"><h2 id={titleId} className="text-2xl font-bold">{title}</h2>
      <p className="mt-3 text-sm text-on-surface-variant">Quản lý phương tiện của công ty.</p>
    </header>
    <form noValidate onSubmit={handleSubmit((data) => {
      if (busy || readOnly) return;
      const plate = data.plateNumber.trim();
      const capacity = data.capacityKg.trim().replace(',', '.');
      let change: VehicleChange;
      if (!vehicle) change = { input: { plateNumber: plate, ...(capacity ? { capacityKg: Number(capacity) } : {}), ...(imageFileId ? { imageFileId } : {}) } };
      else {
        const input: Partial<{ plateNumber: string; capacityKg: number; status: VehicleView['status']; imageFileId: string; clearImage: boolean }> = {};
        if (plate.toUpperCase().replace(/[\s.-]/g, '') !== vehicle.plateNumber) input.plateNumber = plate;
        if (capacity && Number(capacity) !== vehicle.capacityKg) input.capacityKg = Number(capacity);
        if (data.status !== vehicle.status) input.status = data.status;
        if (clearImage && vehicle.imageFileId) input.clearImage = true;
        else if (imageFileId && imageFileId !== vehicle.imageFileId) input.imageFileId = imageFileId;
        if (!Object.keys(input).length) { useUiStore.getState().toastInfo('Thông tin phương tiện chưa thay đổi.'); return; }
        change = { id: vehicle.id, input };
      }
      mutation.mutate(change, {
        onSuccess: (_, __, session) => {
          if (session !== getSessionVersion()) return;
          useUiStore.getState().toastSuccess(vehicle ? 'Đã lưu phương tiện.' : 'Đã thêm phương tiện.');
          onSaved();
        },
        onError: (error, _, session) => {
          if (session !== getSessionVersion()) return;
          const problem = parseApiError(error);
          if (problem.status === 400) {
            const fields = ['plateNumber', 'capacityKg', 'status'] as const;
            const messages = { plateNumber: 'Kiểm tra lại biển số.', capacityKg: 'Kiểm tra lại tải trọng.', status: 'Chọn tình trạng hợp lệ.' };
            const invalid = fields.filter((field) => problem.fieldErrors[field]);
            invalid.forEach((field, index) => setError(field, { message: messages[field] }, { shouldFocus: index === 0 }));
            if (invalid.length) return;
          }
          useUiStore.getState().toastError(vehicleError(error));
          if (problem.status === 403) onForbidden();
        },
      });
    })}>
      <fieldset disabled={mutation.isPending || readOnly} className="space-y-6 p-5 sm:p-8">
        {!readOnly && <ImageUploadField
          label="Hình ảnh phương tiện"
          hint="Tùy chọn. Hỗ trợ JPG, PNG, WEBP tối đa 5 MB."
          shape="landscape"
          value={imagePreviewUrl}
          disabled={mutation.isPending}
          upload={(file) => uploadCompanyFile(companyId, file)}
          onBusyChange={setUploadingImage}
          onUploaded={(file, previewUrl) => {
            setImageFileId(file.id);
            setImagePreviewUrl(previewUrl);
            setClearImage(false);
          }}
          onRemove={() => {
            setImageFileId(null);
            setImagePreviewUrl(null);
            setClearImage(true);
          }}
        />}
        <Input label="Biển số xe" required maxLength={30} placeholder="Nhập biển số xe"
          {...register('plateNumber', { setValueAs: (v: string) => v.trim(), validate: (v) =>
            v.length <= 30 && /^[A-Z0-9]{3,30}$/.test(v.toUpperCase().replace(/[\s.-]/g, '')) || 'Nhập biển số từ 3 đến 30 ký tự chữ và số, có thể kèm dấu cách, chấm hoặc gạch nối.' })}
          error={errors.plateNumber?.message} hint="Biển số sẽ được chuẩn hóa khi lưu." />
        <Input label="Tải trọng tối đa (kg)" inputMode="decimal" placeholder={readOnly ? 'Chưa cập nhật' : 'Nhập tải trọng'}
          {...register('capacityKg', { validate: (v) => {
            const text = v.trim();
            if (!text) return vehicle?.capacityKg == null || 'Nhập tải trọng mới để cập nhật giá trị đã lưu.';
            return /^\d{1,15}([.,]\d{1,3})?$/.test(text) && Number(text.replace(',', '.')) >= 0.001
              || 'Nhập tải trọng từ 0,001 kg, tối đa 15 chữ số nguyên và 3 chữ số thập phân.';
          } })} error={errors.capacityKg?.message} />
        {vehicle ? <Select label="Tình trạng" placeholder="" options={Object.entries(vehicleStatuses).map(([value, label]) => ({ value, label }))}
          {...register('status', { validate: (v) => v in vehicleStatuses || 'Chọn tình trạng hợp lệ.' })} error={errors.status?.message} />
          : <p className="text-sm text-on-surface-variant">Phương tiện mới có trạng thái Hoạt động.</p>}
      </fieldset>
      {readOnly && <p className="px-5 pb-5 text-sm text-on-surface-variant sm:px-8">Thông tin phương tiện đang ở chế độ xem.</p>}
      <footer className="flex flex-wrap items-center justify-between gap-3 border-t border-outline-variant p-5 sm:px-8">
        <Button variant="secondary" className="w-full sm:w-32" disabled={busy} onClick={onClose}>{readOnly ? 'Đóng' : 'Hủy'}</Button>
        {!readOnly && <Button type="submit" className="w-full sm:w-auto sm:min-w-48" disabled={busy} loading={mutation.isPending}>{vehicle ? 'Lưu phương tiện' : 'Thêm phương tiện'}</Button>}
      </footer>
    </form>
  </dialog>;
}

