import { useEffect, useId, useRef } from 'react';
import { useForm } from 'react-hook-form';
import { useQueryClient } from '@tanstack/react-query';
import { X } from 'lucide-react';
import { getSessionVersion } from '@core/api/tokens';
import { parseApiError } from '@core/api/problem';
import { useAuthStore } from '@core/auth/auth.store';
import { useUiStore } from '@core/ui/ui.store';
import { Button } from '@shared/components/Button';
import { FormField } from '@shared/components/FormField';
import { controlClassName, fieldDescriptionIds } from '@shared/components/formStyles';
import { companyApi, companyDiscoveryKeys } from '../api/company.api';
import { companyError } from '../api/company.errors';
import type { CompanyDiscoveryItem } from '../types';

export function JoinCompanyForm({ company, onClose, onConflict }: {
  company: Pick<CompanyDiscoveryItem, 'id' | 'name'>; onClose: () => void; onConflict: () => Promise<void>;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const lock = useRef(false);
  const titleId = useId();
  const messageId = useId();
  const queryClient = useQueryClient();
  const form = useForm<{ message: string }>({ defaultValues: { message: '' }, mode: 'onTouched' });
  const { register, formState: { errors, isSubmitting } } = form;
  useEffect(() => {
    const dialog = ref.current!;
    const previous = document.activeElement as HTMLElement | null;
    if (!dialog.open) dialog.showModal();
    return () => { if (dialog.open) dialog.close(); if (previous?.isConnected) previous.focus(); };
  }, []);
  const submit = form.handleSubmit(async (values) => {
    const actor = useAuthStore.getState().actor;
    if (lock.current || !actor || actor.company) return;
    lock.current = true;
    form.clearErrors();
    const version = getSessionVersion();
    const current = () => version === getSessionVersion() && useAuthStore.getState().actor?.user.id === actor.user.id;
    const invalidate = () => Promise.all([companyDiscoveryKeys.discover(actor.user.id), companyDiscoveryKeys.myRequests(actor.user.id)].map((queryKey) => queryClient.invalidateQueries({ queryKey })));
    try {
      await companyApi.join({ companyId: company.id, message: values.message.trim() || undefined });
      if (!current()) return;
      await invalidate();
      if (!current()) return;
      useUiStore.getState().toastSuccess('Đã gửi yêu cầu gia nhập công ty.');
      onClose();
    } catch (error) {
      if (!current()) return;
      const problem = parseApiError(error);
      if (problem.status === 400) {
        if (problem.fieldErrors.message) form.setError('message', { type: 'server', message: 'Lời nhắn không hợp lệ (tối đa 2.000 ký tự).' }, { shouldFocus: true });
        else form.setError('root.server', { message: 'Thông tin yêu cầu chưa hợp lệ. Vui lòng kiểm tra lại.' });
      } else {
        useUiStore.getState().toastError(problem.status === 409 ? 'Yêu cầu có thể đã được gửi hoặc bạn đã thuộc công ty. Hãy kiểm tra lại trạng thái.' : companyError(error, 'Chưa thể gửi yêu cầu. Kiểm tra kết nối và thử lại.'));
        if (problem.status === 409) { await invalidate(); if (current()) await onConflict(); }
      }
    } finally { lock.current = false; }
  });
  return <dialog ref={ref} aria-labelledby={titleId} onCancel={(event) => { event.preventDefault(); if (!isSubmitting) onClose(); }}
    className="relative m-auto max-h-[calc(100dvh-32px)] w-[min(700px,calc(100vw-32px))] max-w-none overflow-y-auto rounded-md border border-outline-strong bg-surface-container-low p-6 text-on-surface backdrop:bg-inverse-surface/40 sm:p-8">
    <button type="button" disabled={isSubmitting} aria-label="Đóng gửi yêu cầu gia nhập" onClick={onClose} className="absolute right-4 top-4 grid size-11 place-items-center rounded-md hover:bg-surface disabled:opacity-60"><X size={20} aria-hidden="true" /></button>
    <h2 id={titleId} className="pe-12 text-xl font-bold">Gửi yêu cầu gia nhập</h2>
    <p className="mb-6 mt-3 break-words text-sm leading-6 text-on-surface-variant">Gửi yêu cầu tới <strong className="text-on-surface">{company.name}</strong>. Bạn có thể để lại lời nhắn để công ty xét duyệt.</p>
    <form onSubmit={submit} noValidate aria-busy={isSubmitting}>
      {errors.root?.server && <p role="alert" className="mb-5 text-sm text-error">{errors.root.server.message}</p>}
      <fieldset disabled={isSubmitting} className="flex min-w-0 flex-col gap-6 border-0 p-0">
        <FormField id={messageId} label="Lời nhắn (không bắt buộc)" error={errors.message?.message}>
          <textarea id={messageId} {...register('message', { setValueAs: (value: string) => value.trim(), maxLength: { value: 2000, message: 'Lời nhắn tối đa 2.000 ký tự.' } })} rows={4} autoFocus className={`${controlClassName} resize-y`} aria-invalid={Boolean(errors.message)} aria-describedby={fieldDescriptionIds(messageId, false, Boolean(errors.message))} />
        </FormField>
        <div className="flex flex-wrap justify-end gap-3 border-t border-outline-variant pt-5"><Button variant="secondary" onClick={onClose}>Hủy</Button><Button type="submit" loading={isSubmitting} className="min-h-11">Gửi yêu cầu gia nhập</Button></div>
      </fieldset>
    </form>
  </dialog>;
}
