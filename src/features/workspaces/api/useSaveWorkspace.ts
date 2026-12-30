import { useRef, useState } from 'react';
import { useForm } from 'react-hook-form';
import { useQueryClient } from '@tanstack/react-query';
import { apiClient } from '@core/api/client';
import { createIdempotencyKey } from '@core/api/idempotency';
import { parseApiError } from '@core/api/problem';
import { getSessionVersion } from '@core/api/tokens';
import { useAuthStore } from '@core/auth/auth.store';
import type { ActorContext } from '@core/auth/auth.types';
import { AUTH_ME_QUERY_KEY } from '@core/auth/useBootstrapAuth';
import { useUiStore } from '@core/ui/ui.store';
import { workspaceApi } from './workspace.api';
import { workspaceError } from './workspace.errors';
import { workspaceKeys } from './workspace.queries';
import type { Workspace, WorkspacePayload } from '../types';

export function useSaveWorkspace(companyId: string, workspace: Workspace | undefined, onSaved: (workspace: Workspace) => void, companyName: string) {
  const queryClient = useQueryClient();
  const attempt = useRef<{ payload: string; key: string } | null>(null);
  const lock = useRef(false);
  const [saved, setSaved] = useState<Workspace | null>(null);
  const form = useForm<WorkspacePayload>({ defaultValues: { name: workspace?.name ?? '', description: workspace?.description ?? '' }, mode: 'onTouched' });
  const submit = form.handleSubmit(async (values) => {
    if (lock.current) return;
    form.clearErrors('root');
    const version = getSessionVersion();
    const current = () => version === getSessionVersion() && useAuthStore.getState().actor?.company?.companyId === companyId;
    if (!current()) return;
    if (!saved && !useAuthStore.getState().actor?.bundles.includes('DISTRIBUTION')) {
      useUiStore.getState().toastError('Công ty cần bật gói Phân phối để tạo hoặc chỉnh sửa không gian.');
      return;
    }
    lock.current = true;
    let result = saved;
    try {
      if (!result) {
        const payload = { name: values.name.trim(), description: values.description?.trim() ?? '' };
        if (workspace && payload.name === workspace.name && payload.description === (workspace.description ?? '')) { onSaved(workspace); return; }
        const serialized = JSON.stringify(payload);
        if (attempt.current?.payload !== serialized) attempt.current = { payload: serialized, key: createIdempotencyKey('create-workspace') };
        const response = workspace ? await workspaceApi.update(workspace.id, payload) : await workspaceApi.create(payload, attempt.current.key);
        result = { ...response, ownerCompanyName: workspace?.ownerCompanyName ?? companyName };
        if (!current()) return;
        setSaved(result);
        await queryClient.cancelQueries({ queryKey: workspaceKeys.list(companyId) });
        if (!current()) return;
        const updated = result;
        queryClient.setQueryData<Workspace[]>(workspaceKeys.list(companyId), (items) => items
          ? [...items.filter((item) => item.id !== updated.id), updated] : undefined);
        for (const key of ['workspace-list', 'workspaces', 'workspace-switcher']) {
          void queryClient.invalidateQueries({ queryKey: ['company', companyId, key] });
        }
      }
      // Keep a failed /me reload local to this dialog, so retry never repeats POST/PATCH.
      await queryClient.cancelQueries({ queryKey: AUTH_ME_QUERY_KEY });
      if (!current()) return;
      const { data: actor } = await apiClient.get<ActorContext>('/auth/me');
      if (!current()) return;
      const savedId = result.id;
      if (actor.company?.companyId !== companyId || !actor.workspaces.some((item) => item.id === savedId)) {
        throw new Error('Workspace context is not ready.');
      }
      await queryClient.invalidateQueries({ queryKey: AUTH_ME_QUERY_KEY, refetchType: 'none' });
      if (!current()) return;
      queryClient.setQueryData(AUTH_ME_QUERY_KEY, actor);
      useAuthStore.getState().setActor(actor);
      useUiStore.getState().toastSuccess(workspace ? 'Đã lưu thông tin không gian.' : 'Đã tạo không gian làm việc.');
      onSaved(result);
    } catch (error) {
      if (!current()) return;
      const problem = parseApiError(error);
      let validation = false;
      if (!result && problem.status === 400) {
        for (const field of ['name', 'description'] as const) {
          if (problem.fieldErrors[field]) {
            validation = true;
            form.setError(field, { type: 'server', message: field === 'name' ? 'Tên không gian không hợp lệ (tối đa 200 ký tự).' : 'Mô tả không hợp lệ (tối đa 4.000 ký tự).' }, { shouldFocus: true });
          }
        }
        if (!validation) {
          validation = true;
          form.setError('root.server', { message: 'Thông tin không gian chưa hợp lệ. Vui lòng kiểm tra lại.' });
        }
      }
      if (!validation) useUiStore.getState().toastError(result
        ? 'Thông tin đã được lưu. Vui lòng thử lại tải thông tin, không cần lưu lại.'
        : workspaceError(error, 'Chưa thể lưu không gian. Kiểm tra kết nối và thử lại.'));
    } finally { lock.current = false; }
  });
  return { form, submit, saved };
}
