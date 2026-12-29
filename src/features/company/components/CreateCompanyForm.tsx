import { useEffect, useRef } from 'react';
import { X } from 'lucide-react';
import { Button } from '@shared/components/Button';
import { Input } from '@shared/components/Input';
import { useCreateCompany } from '../api/useCreateCompany';

export function CreateCompanyForm({ onClose }: { onClose: () => void }) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const { form, onSubmit, created } = useCreateCompany();
  const { register, formState: { errors, isSubmitting } } = form;
  useEffect(() => {
    const dialog = dialogRef.current!;
    const previous = document.activeElement as HTMLElement | null;
    if (!dialog.open) dialog.showModal();
    return () => {
      if (dialog.open) dialog.close();
      if (previous?.isConnected) previous.focus();
    };
  }, []);
  return <dialog ref={dialogRef} aria-labelledby="create-company-title" onCancel={(event) => { event.preventDefault(); if (!isSubmitting) onClose(); }}
    className="m-auto max-h-[calc(100dvh-32px)] w-[min(784px,calc(100vw-32px))] max-w-none overflow-y-auto rounded-md border border-outline-variant bg-surface-container-low p-6 text-on-surface backdrop:bg-inverse-surface/70 sm:p-8">
    <div className="mb-7 flex items-center justify-between gap-4">
      <h2 id="create-company-title" className="text-2xl font-bold">Tạo công ty</h2>
      <button type="button" disabled={isSubmitting} onClick={onClose} aria-label="Đóng tạo công ty" className="grid size-10 shrink-0 place-items-center rounded-md hover:bg-surface"><X size={20} /></button>
    </div>
    <form onSubmit={onSubmit} noValidate aria-busy={isSubmitting}>
      {errors.root?.server && <p role="alert" className="mb-5 rounded-md border border-red-200 bg-red-50 p-3 text-sm text-error">{errors.root.server.message}</p>}
      <fieldset disabled={isSubmitting || Boolean(created)} className="grid min-w-0 gap-5 border-0 p-0 sm:grid-cols-[1.3fr_1fr]">
        <Input {...register('name', { setValueAs: (value: string) => value.trim(), required: 'Vui lòng nhập tên công ty.', maxLength: { value: 250, message: 'Tên công ty tối đa 250 ký tự.' } })} label="Tên công ty" autoFocus required maxLength={250} error={errors.name?.message} />
        <Input {...register('taxCode', { setValueAs: (value: string) => value.trim(), maxLength: { value: 30, message: 'Mã số thuế tối đa 30 ký tự.' } })} label="Mã số thuế" error={errors.taxCode?.message} />
      </fieldset>
      <p className="my-8 text-sm leading-6 text-on-surface-variant">Bạn sẽ là chủ sở hữu công ty. Sau khi tạo, bạn có thể quản lý hồ sơ, thành viên và các gói chức năng.</p>
      <div className="flex flex-wrap justify-end gap-3">
        <Button variant="secondary" disabled={isSubmitting} onClick={onClose}>Hủy</Button>
        <Button type="submit" loading={isSubmitting}>{created ? 'Thử lại tải thông tin' : 'Tạo công ty'}</Button>
      </div>
    </form>
  </dialog>;
}
