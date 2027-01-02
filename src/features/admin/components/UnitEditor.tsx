import { useEffect, useRef } from 'react';
import { useForm } from 'react-hook-form';
import { getSessionVersion } from '@core/api/tokens';
import { parseApiError } from '@core/api/problem';
import { useUiStore } from '@core/ui/ui.store';
import { Button } from '@shared/components/Button';
import { Input } from '@shared/components/Input';
import { useAdminMutation } from '../api/admin.api';
import { adminError } from '../api/admin.errors';
import type { SystemUnit, UnitInput } from '../types';

export function UnitEditor({ unit, onSaved }: { unit: SystemUnit | null; onSaved: (unit: SystemUnit) => void }) {
  const mutation = useAdminMutation();
  const mounted = useRef(true);
  useEffect(() => { mounted.current = true; return () => { mounted.current = false; }; }, []);
  const { register, handleSubmit, setError, formState: { errors } } = useForm<UnitInput>({ defaultValues: unit ?? { code: '', name: '', allowsFraction: false, active: true } });
  const submit = handleSubmit(async (payload) => {
    if (mutation.isPending) return;
    const session = getSessionVersion();
    try {
      const result = await mutation.mutateAsync({ type: 'unit', id: unit?.id, payload });
      if (!mounted.current || !result.current || !result.unit) return;
      useUiStore.getState().toastSuccess(unit ? 'Đã cập nhật đơn vị tính.' : 'Đã thêm đơn vị tính.');
      onSaved(result.unit);
    } catch (error) {
      if (!mounted.current || session !== getSessionVersion()) return;
      const problem = parseApiError(error);
      if (problem.status === 400 && Object.keys(problem.fieldErrors).length) {
        for (const field of ['code', 'name', 'allowsFraction'] as const) if (problem.fieldErrors[field]) setError(field, { message: field === 'code' ? 'Mã đơn vị chưa hợp lệ (tối đa 30 ký tự).' : field === 'name' ? 'Tên đơn vị chưa hợp lệ (tối đa 100 ký tự).' : 'Giá trị cho phép số lẻ chưa hợp lệ.' }, { shouldFocus: true });
      } else useUiStore.getState().toastError(adminError(error));
    }
  });
  return <form onSubmit={submit} noValidate className="rounded-md border border-outline-variant bg-surface-container-low p-6">
    <h2 className="mb-7 text-xl font-bold">{unit ? 'Chỉnh sửa đơn vị' : 'Thêm đơn vị'}</h2>
    <fieldset disabled={mutation.isPending} className="space-y-6">
      <Input label="Mã đơn vị" required maxLength={30} error={errors.code?.message} {...register('code', { setValueAs: (value: string) => value.trim().toUpperCase(), required: 'Vui lòng nhập mã đơn vị.', maxLength: { value: 30, message: 'Mã tối đa 30 ký tự.' } })} />
      <Input label="Tên đơn vị" required maxLength={100} error={errors.name?.message} {...register('name', { setValueAs: (value: string) => value.trim(), required: 'Vui lòng nhập tên đơn vị.', maxLength: { value: 100, message: 'Tên tối đa 100 ký tự.' } })} />
      <label className="flex items-center gap-3 text-sm"><input type="checkbox" {...register('allowsFraction')} className="size-4 accent-primary" />Cho phép số lượng thập phân</label>
      {errors.allowsFraction && <p role="alert" className="text-sm text-error">{errors.allowsFraction.message}</p>}
      {unit && <label className="flex items-center gap-3 text-sm"><input type="checkbox" {...register('active')} className="size-4 accent-primary" />Đơn vị đang hoạt động</label>}
      <p className="text-sm leading-6 text-on-surface-variant">Đơn vị được dùng chung cho các công ty và không gian. Đơn vị đã sử dụng chỉ cho sửa tên và trạng thái.</p>
      <Button type="submit" loading={mutation.isPending} className="w-full">Lưu đơn vị</Button>
    </fieldset>
  </form>;
}
