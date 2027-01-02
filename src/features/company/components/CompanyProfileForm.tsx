import { useEffect, useRef, useState } from 'react';
import { useForm } from 'react-hook-form';
import { X } from 'lucide-react';
import { parseApiError } from '@core/api/problem';
import { getSessionVersion } from '@core/api/tokens';
import { useUiStore } from '@core/ui/ui.store';
import { Button } from '@shared/components/Button';
import { Input } from '@shared/components/Input';
import type { BundleCode } from '@shared/types/common';
import type { CompanyView, UpdateCompanyPayload } from '../types';
import { useCompanyMutation } from '../api/useCompanyMutation';
import { companyError } from '../api/company.errors';
import { useCompanyBundles } from '../api/company.queries';
import { BundleSettings } from './BundleSettings';

export function CompanyProfileForm({ company, canManageProfile = true, canManageBundles = true, onClose }: {
  company: CompanyView; canManageProfile?: boolean; canManageBundles?: boolean; onClose: () => void;
}) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const mutation = useCompanyMutation(company.id);
  const bundles = useCompanyBundles(company.id);
  const [bundleDraft, setBundleDraft] = useState<Partial<Record<BundleCode, boolean>>>({});
  const [forbidden, setForbidden] = useState(false);
  const form = useForm<UpdateCompanyPayload>({ defaultValues: { name: company.name, taxCode: company.taxCode ?? '' }, mode: 'onTouched' });
  const { register, formState: { errors, isSubmitting } } = form;
  const bundleChanges = (bundles.data ?? []).filter((bundle) => bundleDraft[bundle.code] !== undefined && bundleDraft[bundle.code] !== bundle.enabled);
  useEffect(() => {
    const dialog = dialogRef.current!;
    const previous = document.activeElement as HTMLElement | null;
    if (!dialog.open) dialog.showModal();
    return () => { if (dialog.open) dialog.close(); if (previous?.isConnected) previous.focus(); };
  }, []);
  const submit = form.handleSubmit(async (payload) => {
    const taxCode = payload.taxCode?.trim() || undefined;
    const profileChanged = canManageProfile && !forbidden && (payload.name !== company.name || Boolean(taxCode && taxCode !== company.taxCode));
    if (canManageBundles && bundleChanges.length && bundles.isError) {
      useUiStore.getState().toastError('Chưa thể kiểm tra trạng thái gói chức năng. Vui lòng tải lại các gói trước khi lưu.');
      return;
    }
    const version = getSessionVersion();
    let saved = 0;
    let savingProfile = false;
    try {
      if (profileChanged) {
        savingProfile = true;
        const current = await mutation.mutateAsync({ type: 'profile', payload: { name: payload.name, taxCode } });
        savingProfile = false;
        if (!current) return;
        saved += 1;
      }
      if (canManageBundles) for (const bundle of bundleChanges) {
        const current = await mutation.mutateAsync({ type: 'bundle', code: bundle.code, enabled: bundleDraft[bundle.code]! });
        if (!current) return;
        saved += 1;
      }
      if (saved) useUiStore.getState().toastSuccess('Đã lưu thay đổi công ty.');
      onClose();
    } catch (error) {
      if (version !== getSessionVersion()) return;
      const problem = parseApiError(error);
      if (savingProfile && problem.status === 403) {
        setForbidden(true);
        form.resetField('name', { defaultValue: company.name });
        form.resetField('taxCode', { defaultValue: company.taxCode ?? '' });
      }
      if (problem.fieldErrors.name) form.setError('name', { message: 'Tên công ty không hợp lệ. Vui lòng kiểm tra lại.' });
      if (problem.fieldErrors.taxCode) form.setError('taxCode', { message: 'Mã số thuế không hợp lệ hoặc đã được sử dụng.' });
      const message = companyError(error, 'Chưa thể lưu thay đổi công ty. Vui lòng thử lại.');
      if (saved || !savingProfile || !(problem.fieldErrors.name || problem.fieldErrors.taxCode)) {
        useUiStore.getState().toastError(saved ? `Đã lưu một phần thay đổi. ${message} Các thay đổi còn lại chưa được lưu.` : message);
      }
    }
  });
  return <dialog ref={dialogRef} aria-labelledby="company-edit-title" onCancel={(event) => { event.preventDefault(); if (!isSubmitting) onClose(); }}
    className="m-auto max-h-[calc(100dvh-32px)] w-[min(784px,calc(100vw-32px))] max-w-none overflow-y-auto rounded-md border border-outline-variant bg-surface-container-low p-6 text-on-surface backdrop:bg-inverse-surface/70 sm:p-8">
    <div className="mb-7 flex items-center justify-between gap-4"><h2 id="company-edit-title" className="text-2xl font-bold">Chỉnh sửa công ty</h2><button type="button" aria-label="Đóng chỉnh sửa công ty" disabled={isSubmitting} onClick={onClose} className="grid size-11 shrink-0 place-items-center rounded-md hover:bg-surface"><X size={20} aria-hidden="true" /></button></div>
    <form id="company-profile-form" onSubmit={submit} noValidate aria-busy={isSubmitting}>
      {(!canManageProfile || forbidden) && <p role="status" className="mb-5 text-sm text-on-surface-variant">Bạn không có quyền sửa tên hoặc mã số thuế. {canManageBundles ? 'Bạn vẫn có thể lưu gói chức năng.' : ''}</p>}
      <fieldset disabled={isSubmitting || forbidden || !canManageProfile} className="grid min-w-0 gap-5 border-0 p-0 sm:grid-cols-[1.3fr_1fr]">
        <Input {...register('name', { setValueAs: (value: string) => value.trim(), required: 'Vui lòng nhập tên công ty.', maxLength: { value: 250, message: 'Tên công ty tối đa 250 ký tự.' } })} label="Tên công ty" required error={errors.name?.message} />
        <Input {...register('taxCode', { setValueAs: (value: string) => value.trim(), maxLength: { value: 30, message: 'Mã số thuế tối đa 30 ký tự.' } })} label="Mã số thuế" hint={company.taxCode ? 'Để trống để giữ mã số thuế hiện tại.' : undefined} error={errors.taxCode?.message} />
      </fieldset>
    </form>
    <div className="my-8"><BundleSettings bundles={bundles.data} draft={bundleDraft} loading={bundles.isPending} error={bundles.error}
      disabled={isSubmitting || bundles.isFetching || !canManageBundles} onRetry={() => void bundles.refetch()}
      onChange={(code, enabled) => setBundleDraft((current) => ({ ...current, [code]: enabled }))} /></div>
    <div className="flex flex-wrap justify-between gap-3 border-t border-outline-variant pt-6">
      <Button variant="secondary" disabled={isSubmitting} onClick={onClose}>Đóng</Button>
      <Button type="submit" form="company-profile-form" loading={isSubmitting} disabled={((!canManageProfile || forbidden) && (!canManageBundles || !bundleChanges.length)) || bundles.isPending || bundles.isFetching}>Lưu thay đổi</Button>
    </div>
  </dialog>;
}
