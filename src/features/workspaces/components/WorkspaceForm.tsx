import { useEffect, useRef } from 'react';
import { X } from 'lucide-react';
import { Button } from '@shared/components/Button';
import { Input } from '@shared/components/Input';
import { FormField } from '@shared/components/FormField';
import { controlClassName, fieldDescriptionIds } from '@shared/components/formStyles';
import { useSaveWorkspace } from '../api/useSaveWorkspace';
import type { Workspace } from '../types';

interface WorkspaceFormProps {
  companyId: string;
  companyName: string;
  workspace?: Workspace;
  onSaved: (workspace: Workspace) => void;
  onClose: () => void;
}

export function WorkspaceForm({ companyId, companyName, workspace, onSaved, onClose }: WorkspaceFormProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const { form, submit, saved } = useSaveWorkspace(companyId, workspace, onSaved, companyName);
  const { register, formState: { errors, isSubmitting } } = form;
  useEffect(() => {
    const dialog = dialogRef.current!;
    const previous = document.activeElement as HTMLElement | null;
    if (!dialog.open) dialog.showModal();
    return () => { if (dialog.open) dialog.close(); if (previous?.isConnected) previous.focus(); };
  }, []);
  return <dialog ref={dialogRef} aria-labelledby="workspace-form-title" aria-describedby="workspace-form-description"
    onCancel={(event) => { event.preventDefault(); if (!isSubmitting) onClose(); }}
    className="m-auto max-h-[calc(100dvh-32px)] w-[min(700px,calc(100vw-32px))] max-w-none overflow-y-auto rounded-md border border-outline-strong bg-surface-container-low p-0 text-on-surface backdrop:bg-inverse-surface/40">
    <div className="flex items-start justify-between gap-4 border-b border-outline-variant p-6 sm:px-8">
      <div><h2 id="workspace-form-title" className="text-2xl font-bold">{workspace ? 'Chỉnh sửa không gian' : 'Tạo không gian mới'}</h2>
        <p id="workspace-form-description" className="mt-3 text-sm text-on-surface-variant">{workspace ? 'Thay đổi chỉ được áp dụng khi bạn lưu.' : `Công ty ${companyName} sẽ sở hữu workspace này.`}</p></div>
      <button type="button" aria-label="Đóng biểu mẫu không gian" disabled={isSubmitting} onClick={onClose} className="grid size-11 shrink-0 place-items-center rounded-md hover:bg-surface"><X size={20} aria-hidden="true" /></button>
    </div>
    <form onSubmit={submit} noValidate aria-busy={isSubmitting}>
      {errors.root?.server && <p role="alert" className="px-6 pt-6 text-sm text-error sm:px-8">{errors.root.server.message}</p>}
      <fieldset disabled={isSubmitting || Boolean(saved)} className="flex min-w-0 flex-col gap-6 border-0 p-6 sm:p-8 [&_label]:font-bold [&_label]:text-on-surface">
        {!workspace && <Input label="Công ty sở hữu" value={companyName} readOnly />}
        <Input {...register('name', { setValueAs: (value: string) => value.trim(), required: 'Vui lòng nhập tên không gian.', maxLength: { value: 200, message: 'Tên không gian tối đa 200 ký tự.' } })}
          label="Tên không gian" required error={errors.name?.message} placeholder="Nhập tên không gian làm việc" autoFocus autoComplete="off" />
        <FormField id="workspace-description" label="Mô tả" error={errors.description?.message}>
          <textarea {...register('description', { setValueAs: (value: string) => value.trim(), maxLength: { value: 4000, message: 'Mô tả tối đa 4.000 ký tự.' } })}
            id="workspace-description" rows={4} placeholder="Mô tả mục đích hoạt động và phạm vi hợp tác" aria-invalid={Boolean(errors.description)}
            aria-describedby={fieldDescriptionIds('workspace-description', false, Boolean(errors.description))} className={`${controlClassName} min-h-[126px] resize-y`} />
        </FormField>
      </fieldset>
      {saved && <p role="status" className="px-6 pb-6 text-sm text-on-surface-variant sm:px-8">Đã lưu thông tin không gian. Hãy tải lại thông tin để tiếp tục.</p>}
      <div className="flex flex-wrap justify-end gap-3 border-t border-outline-variant p-6 sm:px-8">
        <Button variant="secondary" className="min-h-11 min-w-24" disabled={isSubmitting} onClick={onClose}>Hủy</Button>
        <Button type="submit" className="min-h-11 sm:min-w-44" loading={isSubmitting}>{saved ? 'Thử lại tải thông tin' : workspace ? 'Lưu thay đổi' : 'Tạo không gian'}</Button>
      </div>
    </form>
  </dialog>;
}
