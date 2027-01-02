import { useEffect, useRef, useState } from 'react';
import { useForm } from 'react-hook-form';
import { getSessionVersion } from '@core/api/tokens';
import { parseApiError } from '@core/api/problem';
import { useUiStore } from '@core/ui/ui.store';
import { Badge } from '@shared/components/Badge';
import { Button } from '@shared/components/Button';
import { Input } from '@shared/components/Input';
import { LoadingSpinner } from '@shared/components/LoadingSpinner';
import { Select } from '@shared/components/Select';
import { companyError } from '../api/company.errors';
import { useCompanyPermissions } from '../api/roles.api';
import { useCompanyRoleMutation } from '../api/useCompanyRoleMutation';
import type { CompanyRole } from '../types';
import { CompanyPermissionPicker } from './CompanyPermissionPicker';
import { CompanyQueryError } from './CompanyQueryError';

export function CompanyRoleEditor({ companyId, role, onSaved, onCancel, onSavingChange }: {
  companyId: string;
  role: CompanyRole | null;
  onSaved: (roleId: string) => void;
  onCancel: () => void;
  onSavingChange: (saving: boolean) => void;
}) {
  const catalog = useCompanyPermissions();
  const mutation = useCompanyRoleMutation(companyId);
  // Keep the role returned by each successful step, so retry never recreates it.
  const persisted = useRef(role);
  const lock = useRef(false);
  const [permissions, setPermissions] = useState(role?.permissions ?? []);
  const form = useForm<{ name: string; status: CompanyRole['status'] }>({ defaultValues: { name: role?.name ?? '', status: role?.status ?? 'ACTIVE' }, mode: 'onTouched' });
  const { register, formState: { errors, isSubmitting } } = form;
  const readOnly = Boolean(role?.systemDefault);
  useEffect(() => {
    if (readOnly) {
      setPermissions(role?.permissions ?? []);
      persisted.current = role;
    }
  }, [readOnly, role]);
  const reset = () => {
    form.reset({ name: persisted.current?.name ?? '', status: persisted.current?.status ?? 'ACTIVE' });
    setPermissions(persisted.current?.permissions ?? []);
  };
  const submit = form.handleSubmit(async (values) => {
    if (readOnly || lock.current) return;
    lock.current = true;
    onSavingChange(true);
    const version = getSessionVersion();
    let saved = false;
    try {
      let current = persisted.current;
      if (!current) {
        const result = await mutation.mutateAsync({ type: 'create', name: values.name });
        if (!result.current || version !== getSessionVersion()) return;
        current = result.role!;
        persisted.current = current;
        saved = true;
      }
      const reactivating = current.status === 'INACTIVE' && values.status === 'ACTIVE';
      if (reactivating) {
        const result = await mutation.mutateAsync({ type: 'permissions', id: current.id, permissions });
        if (!result.current || version !== getSessionVersion()) return;
        current = { ...current, permissions };
        persisted.current = current;
        saved = true;
      }
      if (values.name !== current.name || values.status !== current.status) {
        const result = await mutation.mutateAsync({ type: 'update', id: current.id, name: values.name, status: values.status });
        if (!result.current || version !== getSessionVersion()) return;
        current = result.role!;
        persisted.current = current;
        saved = true;
      }
      if (!reactivating && (permissions.length !== current.permissions.length || permissions.some((code) => !current.permissions.includes(code)))) {
        const result = await mutation.mutateAsync({ type: 'permissions', id: current.id, permissions });
        if (!result.current || version !== getSessionVersion()) return;
        persisted.current = { ...current, permissions };
        saved = true;
      }
      if (saved) useUiStore.getState().toastSuccess('Đã lưu vai trò công ty.');
      onSaved(current.id);
    } catch (error) {
      if (version !== getSessionVersion()) return;
      const problem = parseApiError(error);
      if (problem.fieldErrors.name) form.setError('name', { type: 'server', message: 'Tên vai trò không hợp lệ. Vui lòng nhập từ 1 đến 150 ký tự.' }, { shouldFocus: true });
      if (saved || !problem.fieldErrors.name) {
        const message = companyError(error, 'Chưa thể lưu vai trò. Vui lòng thử lại.');
        useUiStore.getState().toastError(saved ? `Đã lưu một phần vai trò. ${message} Các thay đổi còn lại chưa được lưu.` : message);
      }
    } finally {
      lock.current = false;
      onSavingChange(false);
    }
  });
  return <section aria-labelledby="role-editor-title" className="min-w-0 rounded-md border border-outline-variant bg-surface-container-low p-5 sm:p-6">
    <div className="mb-6 flex flex-wrap items-center justify-between gap-3"><h2 id="role-editor-title" className="text-xl font-bold">Thông tin vai trò</h2><Badge variant={readOnly ? 'warning' : 'neutral'}>{readOnly ? 'Mặc định hệ thống' : persisted.current ? 'Vai trò công ty' : 'Tạo mới'}</Badge></div>
    {readOnly && <p role="status" className="mb-5 text-sm leading-6 text-on-surface-variant">Vai trò Chủ sở hữu mặc định tự động có toàn bộ quyền công ty thuộc các gói chức năng đang bật; chỉ được xem, không thể sửa quyền hoặc ngừng hoạt động.</p>}
    <form onSubmit={submit} noValidate aria-busy={isSubmitting}>
      <fieldset disabled={readOnly || isSubmitting} className="grid min-w-0 gap-5 sm:grid-cols-[minmax(0,1fr)_200px]">
        <Input {...register('name', { setValueAs: (value: string) => value.trim(), required: 'Vui lòng nhập tên vai trò.', maxLength: { value: 150, message: 'Tên vai trò tối đa 150 ký tự.' } })} label="Tên vai trò" placeholder="Nhập tên vai trò" required error={errors.name?.message} />
        <Select {...register('status')} label="Trạng thái" placeholder="" options={[{ value: 'ACTIVE', label: 'Hoạt động' }, { value: 'INACTIVE', label: 'Ngừng hoạt động' }]} />
      </fieldset>
      <div className="mb-5 mt-8 flex flex-wrap items-center justify-between gap-3"><h3 className="text-lg font-bold">Quyền được cấp</h3><span className="text-sm text-on-surface-variant">{permissions.length} quyền đã chọn</span></div>
      {catalog.isPending ? <LoadingSpinner label="Đang tải danh mục quyền..." /> : catalog.isError ? <CompanyQueryError error={catalog.error} onRetry={() => void catalog.refetch()} />
        : <CompanyPermissionPicker permissions={catalog.data} selected={permissions} disabled={readOnly || isSubmitting} onChange={setPermissions} />}
      <p className="mt-5 text-xs leading-5 text-on-surface-variant">Chỉ cấp được các quyền bạn đang có trong công ty và phù hợp với gói chức năng đang bật. Quyền trong workspace được quản lý riêng.</p>
      <div className="mt-6 flex flex-wrap items-center justify-between gap-3 border-t border-outline-variant pt-5">
        <p className="text-xs text-on-surface-variant">* Thông tin bắt buộc</p>
        <div className="flex flex-wrap gap-3"><Button variant="secondary" disabled={isSubmitting} onClick={() => { if (persisted.current) reset(); else onCancel(); }}>{persisted.current ? 'Đặt lại' : 'Hủy'}</Button>
          <Button type="submit" loading={isSubmitting} disabled={readOnly || !catalog.isSuccess || catalog.isFetching}>{persisted.current ? 'Lưu thay đổi' : 'Tạo vai trò'}</Button></div>
      </div>
    </form>
  </section>;
}
