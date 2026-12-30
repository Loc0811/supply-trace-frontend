import { useEffect, useId, useRef, useState, type ReactNode } from 'react';
import { useForm } from 'react-hook-form';
import { FileUp, Loader2, X } from 'lucide-react';
import { parseApiError } from '@core/api/problem';
import { getSessionVersion } from '@core/api/tokens';
import { uploadCompanyFile } from '@core/api/upload';
import { useUiStore } from '@core/ui/ui.store';
import { Button, FormField, Input } from '@shared/components';
import { controlClassName } from '@shared/components/formStyles';
import { formatFileSize } from '@shared/utils/format';
import { useSaveCertificate } from '../api/certificates.api';
import type { CertificateInput, CertificateView } from '../types';

export interface VerifiedPdf {
  file: File;
  fileId: string;
}

interface DialogProps {
  title: string;
  description: string;
  children: ReactNode;
  footer: ReactNode;
  busy?: boolean;
  onClose: () => void;
}

export function CertificateDialog({ title, description, children, footer, busy, onClose }: DialogProps) {
  const dialog = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  useEffect(() => {
    const element = dialog.current!;
    const previous = document.activeElement;
    if (!element.open) element.showModal();
    return () => {
      if (element.open) element.close();
      if (previous instanceof HTMLElement && previous.isConnected) previous.focus({ preventScroll: true });
    };
  }, []);

  return <dialog ref={dialog} aria-labelledby={titleId} aria-busy={busy}
    onCancel={(event) => { event.preventDefault(); if (!busy) onClose(); }}
    onClick={(event) => { if (!busy && event.target === event.currentTarget) onClose(); }}
    className="m-auto max-h-[calc(100dvh-2rem)] w-[calc(100%-2rem)] max-w-[700px] overflow-y-auto rounded-md border border-outline-variant bg-white text-on-surface backdrop:bg-inverse-surface/40">
    <header className="border-b border-outline-variant p-5 sm:p-8">
      <h2 id={titleId} className="text-2xl font-bold wrap-anywhere">{title}</h2>
      <p className="mt-3 text-[15px] text-on-surface-variant">{description}</p>
    </header>
    <div className="p-5 sm:p-8">{children}</div>
    <footer className="flex flex-wrap justify-between gap-3 border-t border-outline-variant p-5 sm:px-8 sm:py-6">{footer}</footer>
  </dialog>;
}

interface UploadProps {
  companyId: string;
  title: string;
  onClose: () => void;
  onContinue: (pdf: VerifiedPdf) => void;
}

export function PdfUploadDialog({ companyId, title, onClose, onContinue }: UploadProps) {
  const [pdf, setPdf] = useState<VerifiedPdf>();
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState('');
  const [dragging, setDragging] = useState(false);

  async function upload(files: File[]) {
    if (uploading || !files.length) return;
    setPdf(undefined);
    setError('');
    const file = files[0];
    if (files.length !== 1) return setError('Vui lòng chọn một tệp PDF.');
    if (file.type !== 'application/pdf' || !/\.pdf$/i.test(file.name)) return setError('Chỉ chấp nhận tệp PDF.');
    if (file.name.length > 255) return setError('Tên tệp không được vượt quá 255 ký tự.');
    if (!file.size || file.size > 10 * 1024 ** 2) return setError('Tệp PDF phải có nội dung và không vượt quá 10 MB.');

    const session = getSessionVersion();
    setUploading(true);
    try {
      const header = await file.slice(0, 5).text();
      if (session !== getSessionVersion()) return;
      if (header !== '%PDF-') return setError('Nội dung tệp không đúng định dạng PDF.');
      const verified = await uploadCompanyFile(companyId, file);
      if (session !== getSessionVersion()) return;
      if (!verified.id || verified.status !== 'AVAILABLE' || verified.contentType !== 'application/pdf') {
        useUiStore.getState().toastError('Tệp PDF chưa được xác minh. Vui lòng tải lại.');
        return;
      }
      setPdf({ file, fileId: verified.id });
    } catch (err) {
      if (session !== getSessionVersion()) return;
      const { status } = parseApiError(err);
      if (status === 400) setError('Vui lòng kiểm tra tên, định dạng và dung lượng tệp PDF.');
      else useUiStore.getState().toastError(status === 403 ? 'Bạn không có quyền tải tệp lên.'
        : status === 422 ? 'Không xác minh được nội dung PDF. Vui lòng chọn lại tệp.'
        : 'Không tải được PDF. Vui lòng thử lại.');
    } finally {
      setUploading(false);
    }
  }

  return <CertificateDialog title={title} description="Tải PDF chứng chỉ để xác minh tệp trước khi nhập thông tin."
    busy={uploading} onClose={onClose} footer={<>
      <Button variant="secondary" className="min-h-11 border border-outline-variant bg-white! enabled:hover:bg-surface! sm:w-[137px]"
        disabled={uploading} onClick={onClose}>Hủy</Button>
      <Button disabled={!pdf || uploading} onClick={() => pdf && onContinue(pdf)} className="min-h-11 sm:w-[251px]">Tiếp tục</Button>
    </>}>
    <label onDragOver={(e) => { e.preventDefault(); if (!uploading) setDragging(true); }}
      onDragLeave={() => setDragging(false)}
      onDrop={(e) => { e.preventDefault(); setDragging(false); void upload(Array.from(e.dataTransfer.files)); }}
      className={`flex min-h-[155px] flex-col items-center justify-center gap-3 rounded-md border border-dashed p-4 text-center focus-within:outline-2 focus-within:outline-link
        ${dragging ? 'border-link bg-primary-container' : 'border-control-outline bg-surface'} ${uploading ? 'cursor-wait' : 'cursor-pointer hover:border-link'}`}>
      <input type="file" accept=".pdf,application/pdf" className="sr-only" disabled={uploading}
        onChange={(event) => { void upload(Array.from(event.target.files ?? [])); event.target.value = ''; }} />
      {uploading ? <Loader2 className="animate-spin text-link" size={38} aria-hidden="true" /> : <FileUp size={42} className="text-link" aria-hidden="true" />}
      <span className="text-[17px] font-semibold" role="status">{uploading ? 'Đang tải lên và xác minh PDF…' : 'Chọn hoặc kéo tệp PDF vào đây'}</span>
      <span className="text-[13px] text-on-surface-variant">Tối đa 10 MB</span>
    </label>
    {error && <p role="alert" className="mt-3 text-sm text-error">{error}</p>}
    {pdf && <div className="mt-6 flex items-center justify-between gap-3 rounded-md bg-surface-container px-5 py-3">
      <div className="min-w-0" role="status">
        <strong className="block wrap-anywhere">{pdf.file.name}</strong>
        <p className="mt-1 text-[13px] text-on-surface-variant">{formatFileSize(pdf.file.size)} • Đã tải lên và xác minh tệp</p>
      </div>
      <button type="button" aria-label="Gỡ tệp PDF" onClick={() => setPdf(undefined)} className="shrink-0 rounded-md p-2 text-link hover:bg-surface-container-highest"><X size={18} /></button>
    </div>}
    <p className="mt-6 text-sm text-on-surface-variant">Ở bước tiếp theo, bạn có thể đối chiếu thông tin với PDF rồi lưu nháp hoặc gửi duyệt.</p>
  </CertificateDialog>;
}

type Fields = Omit<CertificateInput, 'status' | 'fileId'>;
const fieldMessages = {
  number: 'Vui lòng kiểm tra số hiệu.',
  name: 'Vui lòng kiểm tra tên chứng chỉ.',
  issuer: 'Vui lòng kiểm tra đơn vị cấp.',
  scopeDescription: 'Vui lòng kiểm tra phạm vi áp dụng.',
  validFrom: 'Ngày bắt đầu hiệu lực không hợp lệ.',
  validUntil: 'Ngày hết hiệu lực không hợp lệ.',
};

interface FormProps {
  companyId: string;
  certificate?: CertificateView;
  initialPdf: VerifiedPdf;
  onClose: () => void;
  onSaved: () => void;
}

export function CertificateForm({ companyId, certificate, initialPdf, onClose, onSaved }: FormProps) {
  const previous = certificate?.latestRevision;
  const [pdf, setPdf] = useState(initialPdf);
  const [replacing, setReplacing] = useState(false);
  const [preview, setPreview] = useState('');
  const save = useSaveCertificate(companyId);
  const { register, handleSubmit, getValues, setError, formState: { errors } } = useForm<Fields>({
    defaultValues: {
      name: previous?.name ?? '', number: previous?.number ?? '', issuer: previous?.issuer ?? '',
      scopeDescription: previous?.scopeDescription ?? '', validFrom: previous?.validFrom ?? '', validUntil: previous?.validUntil ?? '',
    },
  });
  const scopeId = useId();
  const trim = (value: string) => value.trim();

  useEffect(() => {
    const url = URL.createObjectURL(pdf.file);
    setPreview(url);
    return () => URL.revokeObjectURL(url);
  }, [pdf]);

  const submit = handleSubmit(async (values, event) => {
    if (!pdf.fileId || save.isPending || replacing) return;
    const status = (event?.nativeEvent as SubmitEvent).submitter?.getAttribute('value') === 'SUBMITTED' ? 'SUBMITTED' : 'DRAFT';
    const session = getSessionVersion();
    try {
      await save.mutateAsync({
        id: certificate?.id,
        input: { ...values, number: values.number || undefined, validUntil: values.validUntil || undefined, fileId: pdf.fileId, status },
      });
      if (session !== getSessionVersion()) return;
      useUiStore.getState().toastSuccess(status === 'DRAFT' ? 'Đã lưu bản nháp chứng chỉ.' : 'Đã gửi chứng chỉ để duyệt.');
      onSaved();
    } catch (err) {
      if (session !== getSessionVersion()) return;
      const problem = parseApiError(err);
      if (problem.status === 400) {
        const keys = (Object.keys(fieldMessages) as (keyof Fields)[]).filter((key) => problem.fieldErrors[key]);
        keys.forEach((key) => setError(key, { message: fieldMessages[key] }));
        if (keys.length) return;
      }
      if (problem.status === 422 && problem.detail.includes('validUntil')) {
        setError('validUntil', { message: 'Ngày hết hiệu lực không được trước ngày bắt đầu.' });
        return;
      }
      useUiStore.getState().toastError(problem.status === 403 ? 'Bạn không có quyền gửi chứng nhận.'
        : problem.status === 409 ? 'Chứng chỉ đã bị thu hồi hoặc có phiên bản chưa xét duyệt.'
        : problem.status === 404 ? 'Không tìm thấy chứng chỉ hoặc tệp PDF.'
        : problem.status === 422 ? 'Tệp PDF không còn khả dụng. Vui lòng thay tệp khác.'
        : 'Không lưu được chứng chỉ. Vui lòng thử lại.');
    }
  });

  return <>
    <form noValidate onSubmit={submit}>
      <header className="mb-8 flex flex-wrap items-center justify-between gap-4">
        <div className="min-w-0">
          <h1 className="text-3xl font-bold">{previous ? 'Tạo phiên bản mới' : 'Thêm chứng chỉ'}</h1>
          <p className="mt-3 text-[15px] text-on-surface-variant">Đối chiếu thông tin với PDF gốc trước khi gửi duyệt.</p>
        </div>
        <div className="flex flex-wrap gap-3">
          <Button disabled={save.isPending} variant="secondary" onClick={onClose}>Hủy</Button>
          <Button type="submit" value="DRAFT" disabled={save.isPending} loading={save.isPending && save.variables.input.status === 'DRAFT'}
            className="min-h-11 sm:w-[181px]">Lưu nháp</Button>
        </div>
      </header>
      <div className="grid items-start gap-6 md:grid-cols-[minmax(0,514fr)_minmax(0,580fr)]">
        <section className="min-w-0 overflow-hidden rounded-md border border-outline-variant bg-surface-container-high">
          <div className="flex min-h-14 items-center gap-3 bg-inverse-surface px-5 py-3 text-[15px] text-white">
            <span className="flex-1 truncate" title={pdf.file.name}>{pdf.file.name}</span>
            <button type="button" className="shrink-0 text-sm font-semibold text-primary hover:underline" disabled={save.isPending}
              onClick={() => setReplacing(true)}>Đổi PDF</button>
          </div>
          {preview && <iframe src={`${preview}#toolbar=0&navpanes=0&view=FitH`} title="Bản xem trước PDF"
            className="h-[38dvh] min-h-64 w-full md:h-[580px]" />}
          <div className="flex flex-wrap items-center justify-between gap-3 p-5 text-sm">
            <span className="text-on-surface-variant">{formatFileSize(pdf.file.size)} • Đã xác minh</span>
            <a href={preview} target="_blank" rel="noopener noreferrer" className="font-bold text-link hover:underline">Mở PDF gốc</a>
          </div>
        </section>
        <section className="min-w-0 rounded-md border border-outline-variant bg-white p-4 sm:p-6">
          <h2 className="mb-6 text-[19px] font-bold">Thông tin chứng chỉ</h2>
          <fieldset disabled={save.isPending} className="grid min-w-0 gap-5">
            <div className="grid gap-4 sm:grid-cols-[minmax(0,148fr)_minmax(0,368fr)] md:grid-cols-1 xl:grid-cols-[minmax(0,148fr)_minmax(0,368fr)]">
              <Input label="Số hiệu" maxLength={150} {...register('number', { setValueAs: trim })} error={errors.number?.message} />
              <Input label="Tên chứng chỉ" required maxLength={250} error={errors.name?.message}
                {...register('name', { setValueAs: trim, required: 'Vui lòng nhập tên chứng chỉ.' })} />
            </div>
            <Input label="Đơn vị cấp" required maxLength={250} error={errors.issuer?.message}
              {...register('issuer', { setValueAs: trim, required: 'Vui lòng nhập đơn vị cấp.' })} />
            <FormField id={scopeId} label="Phạm vi áp dụng" required error={errors.scopeDescription?.message}>
              <textarea id={scopeId} className={controlClassName} rows={3} required maxLength={10000}
                aria-invalid={!!errors.scopeDescription} aria-describedby={errors.scopeDescription ? `${scopeId}-error` : undefined}
                {...register('scopeDescription', { setValueAs: trim, required: 'Vui lòng nhập phạm vi áp dụng.' })} />
            </FormField>
            <div className="grid gap-4 sm:grid-cols-2 md:grid-cols-1 xl:grid-cols-2">
              <Input type="date" label="Hiệu lực từ" required error={errors.validFrom?.message}
                {...register('validFrom', { required: 'Vui lòng chọn ngày bắt đầu hiệu lực.', deps: 'validUntil' })} />
              <Input type="date" label="Đến ngày (nếu có)" error={errors.validUntil?.message}
                {...register('validUntil', { validate: (end) => !end || end >= getValues('validFrom') || 'Ngày hết hiệu lực không được trước ngày bắt đầu.' })} />
            </div>
            <Button type="submit" value="SUBMITTED" className="mt-4 min-h-11 w-full"
              loading={save.isPending && save.variables.input.status === 'SUBMITTED'}>Gửi duyệt</Button>
          </fieldset>
        </section>
      </div>
    </form>
    {replacing && <PdfUploadDialog companyId={companyId} title="Đổi PDF" onClose={() => setReplacing(false)}
      onContinue={(next) => { setPdf(next); setReplacing(false); }} />}
  </>;
}
