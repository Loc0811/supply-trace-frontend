import { useRef, useState } from 'react';
import { useForm } from 'react-hook-form';
import { useAuthStore } from '@core/auth/auth.store';
import { getSessionVersion } from '@core/api/tokens';
import { parseApiError } from '@core/api/problem';
import { useUiStore } from '@core/ui/ui.store';
import { Badge } from '@shared/components/Badge';
import { Button } from '@shared/components/Button';
import { Input } from '@shared/components/Input';
import { Select } from '@shared/components/Select';
import { LoadingSpinner } from '@shared/components/LoadingSpinner';
import { useWorkspacePermissionCatalog } from '../api/workspace.queries';
import { useMyWorkspacePermissions } from '../api/workspaceRoles.api';
import { useWorkspacePeopleMutation } from '../api/useWorkspacePeopleMutation';
import { workspaceError } from '../api/workspace.errors';
import { workspacePermissionRestriction } from '../api/workspace.ceiling';
import type { Workspace, WorkspaceRole } from '../types';
import { WorkspacePermissionPicker } from './WorkspacePermissionPicker';
import { WorkspaceQueryError } from './WorkspaceQueryError';

export function WorkspaceRoleEditor({ companyId, workspace, role, onSaved, onCancel, onSavingChange }: {
  companyId: string; workspace: Workspace; role: WorkspaceRole | null;
  onSaved: (roleId: string) => void; onCancel: () => void; onSavingChange: (saving: boolean) => void;
}) {
  const catalog = useWorkspacePermissionCatalog();
  const activeBundles = useAuthStore((state) => state.actor?.bundles) ?? [];
  const myPermissions = useMyWorkspacePermissions(companyId, workspace.id);
  const mutation = useWorkspacePeopleMutation(companyId, workspace.id);
  const persisted = useRef(role);
  const lock = useRef(false);
  const [permissions, setPermissions] = useState(role?.permissions ?? []);
  const form = useForm<{ name: string; status: WorkspaceRole['status'] }>({ defaultValues: { name: role?.name ?? '', status: role?.status ?? 'ACTIVE' }, mode: 'onTouched' });
  const { register, formState: { errors, isSubmitting } } = form;
  const invalid = catalog.isSuccess && myPermissions.isSuccess && (permissions.length > 100 || permissions.some((code) => {
    const permission = catalog.data.find((item) => item.code === code);
    const reason = workspacePermissionRestriction(permission, myPermissions.data, activeBundles);
    if (reason === 'bundle') return !persisted.current?.permissions.includes(code) || !myPermissions.data.includes(code);
    return Boolean(reason);
  }));
  const fetching = catalog.isFetching || myPermissions.isFetching;
  const blocked = !catalog.isSuccess || !myPermissions.isSuccess || fetching || invalid;
  const currentSession = (version: number) => version === getSessionVersion() && useAuthStore.getState().actor?.company?.companyId === companyId;
  const submit = form.handleSubmit(async (values) => {
    if (lock.current || blocked) return;
    lock.current = true;
    onSavingChange(true);
    const version = getSessionVersion();
    let saved = false;
    try {
      let current = persisted.current;
      if (!current) {
        const result = await mutation.mutateAsync({ type: 'create', name: values.name });
        if (!result.current || !currentSession(version)) return;
        current = result.role!;
        persisted.current = current;
        saved = true;
      }
      // Remove stale permissions before reactivating: activation validates the ceiling too.
      const reactivating = current.status === 'INACTIVE' && values.status === 'ACTIVE';
      if (reactivating) {
        const result = await mutation.mutateAsync({ type: 'permissions', id: current.id, permissions });
        if (!result.current || !currentSession(version)) return;
        current = { ...current, permissions: [...permissions] };
        persisted.current = current;
        saved = true;
      }
      if (values.name !== current.name || values.status !== current.status) {
        const result = await mutation.mutateAsync({ type: 'update', id: current.id, name: values.name, status: values.status });
        if (!result.current || !currentSession(version)) return;
        current = result.role!;
        persisted.current = current;
        saved = true;
      }
      if (!reactivating && (permissions.length !== current.permissions.length || permissions.some((code) => !current.permissions.includes(code)))) {
        const result = await mutation.mutateAsync({ type: 'permissions', id: current.id, permissions });
        if (!result.current || !currentSession(version)) return;
        persisted.current = { ...current, permissions: [...permissions] };
        saved = true;
      }
      if (saved) useUiStore.getState().toastSuccess('Đã lưu vai trò không gian.');
      onSaved(current.id);
    } catch (error) {
      if (!currentSession(version)) return;
      const problem = parseApiError(error);
      const invalidName = problem.status === 400 && Boolean(problem.fieldErrors.name);
      if (invalidName) form.setError('name', { type: 'server', message: 'Tên vai trò không hợp lệ. Vui lòng nhập từ 1 đến 150 ký tự.' }, { shouldFocus: true });
      if (saved || !invalidName) {
        const message = problem.status === 409 ? 'Tên vai trò đã được sử dụng hoặc thông tin đã thay đổi. Vui lòng kiểm tra lại.' : workspaceError(error, 'Chưa thể lưu vai trò không gian. Vui lòng thử lại.');
        useUiStore.getState().toastError(saved ? `Đã lưu một phần vai trò. ${message} Các thay đổi còn lại chưa được lưu.` : message);
      }
    } finally { lock.current = false; onSavingChange(false); }
  });
  return <section aria-labelledby="workspace-role-editor-title" className="min-w-0 rounded-md border border-outline-variant bg-surface-container-low p-5 sm:p-6">
    <header className="mb-6 flex flex-wrap items-center justify-between gap-3"><h2 id="workspace-role-editor-title" className="text-xl font-bold">Thông tin vai trò</h2><Badge>{persisted.current ? 'Vai trò không gian' : 'Tạo mới'}</Badge></header>
    <form onSubmit={submit} noValidate aria-busy={isSubmitting}>
      <fieldset disabled={isSubmitting} className="grid min-w-0 gap-5 sm:grid-cols-[minmax(0,1fr)_200px]">
        <Input {...register('name', { setValueAs: (value: string) => value.trim(), required: 'Vui lòng nhập tên vai trò.', maxLength: { value: 150, message: 'Tên vai trò tối đa 150 ký tự.' } })} label="Tên vai trò" placeholder="Nhập tên vai trò" required error={errors.name?.message} />
        <Select {...register('status')} label="Trạng thái" placeholder="" options={[{ value: 'ACTIVE', label: 'Hoạt động' }, { value: 'INACTIVE', label: 'Ngừng hoạt động' }]} />
      </fieldset>
      <div className="mb-5 mt-8 flex flex-wrap items-center justify-between gap-3"><h3 className="text-lg font-bold">Quyền được cấp</h3><span className="text-sm text-on-surface-variant">{permissions.length} quyền đã chọn</span></div>
      {myPermissions.isPending || catalog.isPending ? <LoadingSpinner label="Đang tải danh mục và giới hạn quyền..." />
        : myPermissions.isError ? <WorkspaceQueryError error={myPermissions.error} onRetry={() => void myPermissions.refetch()} />
        : catalog.isError ? <WorkspaceQueryError error={catalog.error} onRetry={() => void catalog.refetch()} />
        : <WorkspacePermissionPicker catalog={catalog.data} ceiling={myPermissions.data} selected={permissions} disabled={isSubmitting || fetching} onChange={setPermissions} />}
      {invalid && <p role="status" className="mt-4 text-sm text-on-surface-variant">Bỏ chọn các quyền không khả dụng và chỉ giữ tối đa 100 quyền trước khi lưu.</p>}
      <footer className="mt-6 flex flex-wrap items-center justify-between gap-3 border-t border-outline-variant pt-5"><p className="text-xs text-on-surface-variant">* Thông tin bắt buộc</p><div className="flex flex-wrap gap-3">
        <Button variant="secondary" disabled={isSubmitting} onClick={() => { if (!persisted.current) onCancel(); else { form.reset({ name: persisted.current.name, status: persisted.current.status }); setPermissions([...persisted.current.permissions]); } }}>{persisted.current ? 'Đặt lại' : 'Hủy'}</Button>
        <Button type="submit" loading={isSubmitting} disabled={blocked}>{persisted.current ? 'Lưu thay đổi' : 'Tạo vai trò'}</Button>
      </div></footer>
    </form>
  </section>;
}
