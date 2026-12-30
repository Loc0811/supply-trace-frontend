import { useEffect, useRef } from 'react';
import { useForm } from 'react-hook-form';
import { useQueryClient } from '@tanstack/react-query';
import { z } from 'zod';
import { X } from 'lucide-react';
import { parseApiError } from '@core/api/problem';
import { getSessionVersion } from '@core/api/tokens';
import { useAuthStore } from '@core/auth/auth.store';
import { useUiStore } from '@core/ui/ui.store';
import { Button } from '@shared/components/Button';
import { Input } from '@shared/components/Input';
import { FormField } from '@shared/components/FormField';
import { controlClassName, fieldDescriptionIds } from '@shared/components/formStyles';
import { workspaceApi } from '../api/workspace.api';
import { workspaceError } from '../api/workspace.errors';
import { workspaceKeys } from '../api/workspace.queries';
import type { WorkspaceDiscoveryItem, WorkspaceJoinPayload } from '../types';

export function WorkspaceJoinForm({ companyId, workspace, onSubmitted, onClose }: {
  companyId: string; workspace?: Pick<WorkspaceDiscoveryItem, 'id' | 'name'>; onSubmitted: () => void; onClose: () => void;
}) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const lock = useRef(false);
  const queryClient = useQueryClient();
  const form = useForm<WorkspaceJoinPayload>({ defaultValues: { workspaceId: workspace?.id ?? '', message: '' }, mode: 'onTouched' });
  const { register, formState: { errors, isSubmitting } } = form;
  useEffect(() => {
    const dialog = dialogRef.current!;
    const previous = document.activeElement as HTMLElement | null;
    if (!dialog.open) dialog.showModal();
    return () => { if (dialog.open) dialog.close(); if (previous?.isConnected) previous.focus(); };
  }, []);
  const submit = form.handleSubmit(async (payload) => {
    if (lock.current || useAuthStore.getState().actor?.company?.companyId !== companyId) return;
    form.clearErrors('root');
    lock.current = true;
    const version = getSessionVersion();
    const current = () => version === getSessionVersion() && useAuthStore.getState().actor?.company?.companyId === companyId;
    const invalidateRequests = () => Promise.all([workspaceKeys.discover(companyId), workspaceKeys.myRequests(companyId)]
      .map((queryKey) => queryClient.invalidateQueries({ queryKey })));
    try {
      await workspaceApi.join({ workspaceId: payload.workspaceId, message: payload.message?.trim() || undefined });
      if (!current()) return;
      await invalidateRequests();
      if (!current()) return;
      useUiStore.getState().toastSuccess('Đã gửi yêu cầu tham gia không gian.');
      onSubmitted();
      onClose();
    } catch (error) {
      if (!current()) return;
      const problem = parseApiError(error);
      if (problem.status === 400) {
        if (problem.fieldErrors.message) form.setError('message', { message: 'Lời nhắn không hợp lệ (tối đa 2.000 ký tự).' });
        else form.setError('root.server', { message: 'Thông tin yêu cầu chưa hợp lệ. Vui lòng kiểm tra lại mã không gian và lời nhắn.' });
      } else {
        useUiStore.getState().toastError(workspaceError(error, 'Chưa thể gửi yêu cầu. Kiểm tra kết nối và thử lại.'));
        if (problem.status === 409) await invalidateRequests();
      }
    } finally { lock.current = false; }
  });
  const workspaceField = register('workspaceId', { setValueAs: (value: string) => value.trim().toLowerCase(), required: 'Vui lòng nhập mã không gian.', validate: (value) => z.string().uuid().safeParse(value).success || 'Mã không gian phải đúng định dạng UUID.' });
  return <dialog ref={dialogRef} aria-labelledby="workspace-join-heading"
    onCancel={(event) => { event.preventDefault(); if (!isSubmitting) onClose(); }}
    className="relative m-auto max-h-[calc(100dvh-32px)] w-[min(700px,calc(100vw-32px))] max-w-none overflow-y-auto rounded-md border border-outline-strong bg-surface-container-low p-6 text-on-surface backdrop:bg-inverse-surface/40 sm:p-8">
    <button type="button" aria-label="Đóng tham gia không gian" disabled={isSubmitting} onClick={onClose} className="absolute right-4 top-4 grid size-11 place-items-center rounded-md hover:bg-surface disabled:cursor-not-allowed disabled:opacity-60"><X size={20} aria-hidden="true" /></button>
    <h2 id="workspace-join-heading" className="pe-12 text-xl font-bold">{workspace ? 'Gửi yêu cầu tham gia' : 'Tham gia bằng mã không gian'}</h2>
    <p className="mb-6 mt-3 text-sm leading-6 text-on-surface-variant">{workspace ? 'Bạn có thể gửi lời nhắn tới công ty chủ quản trước khi được xét duyệt.' : 'Nhập mã không gian (UUID) do công ty chủ quản cung cấp để gửi yêu cầu tham gia.'}</p>
    <form onSubmit={submit} noValidate aria-busy={isSubmitting}>
      {errors.root?.server && <p role="alert" className="mb-5 text-sm text-error">{errors.root.server.message}</p>}
      <fieldset disabled={isSubmitting} className="flex min-w-0 flex-col gap-6 border-0 p-0">
        {workspace ? <><input type="hidden" {...workspaceField} /><Input label="Không gian làm việc" value={workspace.name} readOnly />{errors.workspaceId && <p role="alert" className="text-sm text-error">{errors.workspaceId.message}</p>}</>
          : <Input {...workspaceField} label="Mã không gian" required placeholder="xxxxxxxx-xxxx-xxxx-xxxx-xxxxxxxxxxxx" autoFocus autoComplete="off" error={errors.workspaceId?.message} />}
        <FormField id="workspace-join-message" label="Lời nhắn (không bắt buộc)" error={errors.message?.message}>
          <textarea {...register('message', { setValueAs: (value: string) => value.trim(), maxLength: { value: 2000, message: 'Lời nhắn tối đa 2.000 ký tự.' } })}
            id="workspace-join-message" rows={4} autoFocus={Boolean(workspace)} className={`${controlClassName} resize-y`} aria-invalid={Boolean(errors.message)}
            aria-describedby={fieldDescriptionIds('workspace-join-message', false, Boolean(errors.message))} />
        </FormField>
        <div className="flex flex-wrap justify-end gap-3 border-t border-outline-variant pt-5"><Button variant="secondary" onClick={onClose}>Hủy</Button><Button type="submit" loading={isSubmitting} className="min-h-11">Gửi yêu cầu tham gia</Button></div>
      </fieldset>
    </form>
  </dialog>;
}
