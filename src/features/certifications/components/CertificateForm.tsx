import { parseApiError } from '@core/api/problem';
import { getSessionVersion } from '@core/api/tokens';
import { uploadCompanyFile } from '@core/api/upload';
import { useAuthStore } from '@core/auth/auth.store';
import { useUiStore } from '@core/ui/ui.store';
import { Button, DatePicker, FormField, Input, Select } from '@shared/components';
import { controlClassName } from '@shared/components/formStyles';
import { formatFileSize } from '@shared/utils/format';
import { FileUp, Loader2, X } from 'lucide-react';
import { useEffect, useId, useRef, useState, type ReactNode } from 'react';
import { Controller, useForm } from 'react-hook-form';
import { useCertificatePdf, useSaveCertificate } from '../api/certificates.api';
import { forgetExtraction, useStartExtraction } from '../api/extraction.api';
import { certificateScopeLabels, type CertificateInput, type CertificatePdf, type CertificateScope, type CertificateView, type ExtractionResult } from '../types';
import { ExtractionPanel } from './ExtractionPanel';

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
    onClick={(event) => {
      if (busy || event.target !== event.currentTarget) return;
      const rect = event.currentTarget.getBoundingClientRect();
      if (event.clientX < rect.left || event.clientX > rect.right || event.clientY < rect.top || event.clientY > rect.bottom) onClose();
    }}
    className="m-auto max-h-[calc(100dvh-2rem)] w-[calc(100%-2rem)] max-w-[700px] overflow-y-auto rounded-md border border-outline-variant bg-white text-on-surface backdrop:bg-inverse-surface/40">
    <header className="border-b border-outline-variant p-5 sm:p-8">
      <h2 id={titleId} className="text-2xl font-bold wrap-anywhere">{title}</h2>
      <p className="mt-3 text-[15px] text-on-surface-variant">{description}</p>
    </header>
    <div className="p-5 sm:p-8">{children}</div>
    <footer className="flex flex-wrap justify-between gap-3 border-t border-outline-variant p-5 sm:px-8 sm:py-6">{footer}</footer>
  </dialog>;
}

async function checkPdf(files: File[]) {
  const file = files[0];
  if (files.length !== 1) return 'Vui lòng chọn một tệp PDF.';
  if (file.type !== 'application/pdf' || !/\.pdf$/i.test(file.name)) return 'Chỉ chấp nhận tệp PDF.';
  if (file.name.length > 255) return 'Tên tệp không được vượt quá 255 ký tự.';
  if (!file.size || file.size > 10 * 1024 ** 2) return 'Tệp PDF phải có nội dung và không vượt quá 10 MB.';
  if (await file.slice(0, 5).text() !== '%PDF-') return 'Nội dung tệp không đúng định dạng PDF.';
}

function usePdfActions(companyId: string, certificateId?: string) {
  const start = useStartExtraction(companyId);
  const [uploading, setUploading] = useState(false);

  async function verify(pdf: CertificatePdf, update: (pdf: CertificatePdf) => void) {
    if (pdf.fileId) return pdf.fileId;
    if (!pdf.file) return;
    const session = getSessionVersion();
    setUploading(true);
    try {
      const file = await uploadCompanyFile(companyId, pdf.file);
      if (session !== getSessionVersion()) return;
      if (!file.id || file.status !== 'AVAILABLE' || file.contentType !== 'application/pdf') {
        useUiStore.getState().toastError('Tệp PDF chưa được xác minh. Vui lòng tải lại.');
        return;
      }
      // Retain a verified upload even if the following POST fails.
      update({ ...pdf, fileId: file.id });
      return file.id;
    } catch (err) {
      if (session !== getSessionVersion()) return;
      const { status } = parseApiError(err);
      useUiStore.getState().toastError(status === 403 ? 'Bạn không có quyền tải tệp lên.'
        : status === 422 ? 'Không xác minh được nội dung PDF. Vui lòng chọn lại tệp.'
        : status === 429 ? 'Bạn tải tệp quá nhanh. Vui lòng thử lại sau.'
        : 'Không tải được PDF. Vui lòng thử lại.');
    } finally {
      setUploading(false);
    }
  }

  async function extract(pdf: CertificatePdf, update: (pdf: CertificatePdf) => void) {
    const session = getSessionVersion();
    const fileId = await verify(pdf, update);
    if (!fileId || session !== getSessionVersion()) return;
    try {
      const { jobId } = await start.mutateAsync({ fileId, certificateId });
      if (session === getSessionVersion()) return { ...pdf, fileId, jobId };
    } catch (err) {
      if (session !== getSessionVersion()) return;
      const { status } = parseApiError(err);
      useUiStore.getState().toastError(status === 403 ? 'Bạn không có quyền yêu cầu AI đọc chứng chỉ.'
        : status === 429 ? 'Quá nhiều yêu cầu đọc PDF. Vui lòng thử lại sau.'
        : status === 404 || status === 422 ? 'Tệp PDF không khả dụng. Vui lòng đổi tệp.'
        : 'Không thể bắt đầu đọc PDF. Bạn có thể thử lại hoặc nhập thủ công.');
    }
  }

  return { verify, extract, busy: uploading || start.isPending };
}

interface UploadProps {
  certificateId?: string;
  replacing?: boolean;
  companyId: string;
  title: string;
  onClose: () => void;
  onContinue: (pdf: CertificatePdf) => void;
}

export function PdfUploadDialog({ companyId, certificateId, replacing, title, onClose, onContinue }: UploadProps) {
  const [pdf, setPdf] = useState<CertificatePdf>();
  const actions = usePdfActions(companyId, certificateId);
  const [checking, setChecking] = useState(false);
  const [error, setError] = useState('');
  const [dragging, setDragging] = useState(false);
  const busy = checking || actions.busy;

  async function choose(files: File[]) {
    if (busy || !files.length) return;
    setPdf(undefined);
    setError('');
    setChecking(true);
    try {
      const problem = await checkPdf(files);
      if (problem) return setError(problem);
      const next = { file: files[0], fileId: null };
      if (replacing) onContinue(next);
      else setPdf(next);
    } catch {
      setError('Không đọc được tệp. Vui lòng chọn lại PDF.');
    } finally {
      setChecking(false);
    }
  }

  async function read() {
    if (!pdf || busy) return;
    const next = await actions.extract(pdf, setPdf);
    if (next) onContinue(next);
  }

  return <CertificateDialog title={title} description={replacing ? "Chọn PDF mới để thay tệp hiện tại." : "Chọn PDF chứng chỉ để AI đọc hoặc nhập thông tin thủ công."}
    busy={busy} onClose={onClose} footer={<>
      <Button variant="secondary" className="min-h-11 sm:w-[137px]" disabled={busy} onClick={onClose}>Hủy</Button>
      {pdf && <div className="flex flex-wrap gap-3">
        <Button variant="secondary" disabled={busy} onClick={() => onContinue(pdf)}>Nhập thủ công</Button>
        <Button disabled={busy} loading={actions.busy} onClick={() => void read()} className="min-h-11 sm:w-48">Đọc bằng AI</Button>
      </div>}
    </>}>
    <label onDragOver={(e) => { e.preventDefault(); if (!busy) setDragging(true); }}
      onDragLeave={() => setDragging(false)}
      onDrop={(e) => { e.preventDefault(); setDragging(false); void choose(Array.from(e.dataTransfer.files)); }}
      className={`flex min-h-[155px] flex-col items-center justify-center gap-3 rounded-md border border-dashed p-4 text-center focus-within:outline-2 focus-within:outline-link
        ${dragging ? 'border-link bg-primary-container' : 'border-control-outline bg-surface'} ${busy ? 'cursor-wait' : 'cursor-pointer hover:border-link'}`}>
      <input type="file" accept=".pdf,application/pdf" className="sr-only" disabled={busy}
        onChange={(event) => { void choose(Array.from(event.target.files ?? [])); event.target.value = ''; }} />
      {busy ? <Loader2 className="animate-spin text-link" size={38} aria-hidden="true" /> : <FileUp size={42} className="text-link" aria-hidden="true" />}
      <span className="text-[17px] font-semibold" role="status">{checking ? 'Đang kiểm tra PDF…' : busy ? 'Đang chuẩn bị đọc PDF…' : 'Chọn hoặc kéo tệp PDF vào đây'}</span>
      <span className="text-[13px] text-on-surface-variant">Tối đa 10 MB</span>
    </label>
    {error && <p role="alert" className="mt-3 text-sm text-error">{error}</p>}
    {pdf?.file && <div className="mt-6 flex items-center justify-between gap-3 rounded-md bg-surface-container px-5 py-3">
      <div className="min-w-0" role="status">
        <strong className="block wrap-anywhere">{pdf.file.name}</strong>
        <p className="mt-1 text-[13px] text-on-surface-variant">{formatFileSize(pdf.file.size)} • {pdf.fileId ? 'Đã xác minh' : 'Chưa tải lên'}</p>
      </div>
      <button type="button" disabled={busy} aria-label="Gỡ tệp PDF" onClick={() => setPdf(undefined)} className="shrink-0 rounded-md p-2 text-link hover:bg-surface-container-highest"><X size={18} /></button>
    </div>}
    <p className="mt-6 text-sm text-on-surface-variant">Ở bước tiếp theo, bạn có thể đối chiếu thông tin với PDF rồi lưu nháp hoặc gửi duyệt.</p>
  </CertificateDialog>;
}

type Fields = Omit<CertificateInput, 'status' | 'fileId' | 'scope'> & { scope: CertificateScope | '' };
const fieldMessages = {
  number: 'Vui lòng kiểm tra số hiệu.',
  name: 'Vui lòng kiểm tra tên chứng chỉ.',
  issuer: 'Vui lòng kiểm tra đơn vị cấp.',
  scopeDescription: 'Vui lòng kiểm tra phạm vi áp dụng.',
  validFrom: 'Ngày bắt đầu hiệu lực không hợp lệ.',
  validUntil: 'Ngày hết hiệu lực không hợp lệ.',
};

function PdfContent({ file, verified }: { file: Blob; verified: boolean }) {
  const [preview, setPreview] = useState('');
  useEffect(() => {
    const url = URL.createObjectURL(file);
    setPreview(url);
    return () => URL.revokeObjectURL(url);
  }, [file]);

  return <>
    {preview && <iframe src={`${preview}#toolbar=0&navpanes=0&view=FitH`} title="Bản xem trước PDF"
      className="h-[38dvh] min-h-64 w-full md:h-[580px]" />}
    <div className="flex flex-wrap items-center justify-between gap-3 p-5 text-sm">
      <span className="text-on-surface-variant">{formatFileSize(file.size)} • {verified ? 'Đã xác minh' : 'Chưa tải lên'}</span>
      {preview && <a href={preview} target="_blank" rel="noopener noreferrer" className="font-bold text-link hover:underline">Mở PDF gốc</a>}
    </div>
  </>;
}

function RestoredPdf({ companyId, fileId }: { companyId: string; fileId: string }) {
  const pdf = useCertificatePdf(companyId, fileId);
  if (pdf.data) return <PdfContent file={pdf.data} verified />;
  if (pdf.isPending) return <p role="status" className="p-5">Đang tải PDF…</p>;
  return <div className="p-5 text-sm">
    {pdf.error && parseApiError(pdf.error).status === 403 ? 'Bạn không có quyền xem PDF này.' :
      <Button variant="secondary" loading={pdf.isFetching} onClick={() => void pdf.refetch()}>Tải lại PDF</Button>}
  </div>;
}

interface FormProps {
  companyId: string;
  certificate?: CertificateView;
  initialPdf: CertificatePdf;
  onClose: () => void;
  onSaved: () => void;
}

export function CertificateForm({ companyId, certificate, initialPdf, onClose, onSaved }: FormProps) {
  const previous = certificate?.latestRevision;
  const bundles = useAuthStore((s) => s.actor?.bundles);
  const activeScopes = (Object.keys(certificateScopeLabels) as CertificateScope[]).filter((scope) => bundles?.includes(scope));
  const scopesKey = activeScopes.join(',');
  const [pdf, setPdf] = useState(initialPdf);
  const [replacing, setReplacing] = useState(false);
  const actions = usePdfActions(companyId, certificate?.id);
  const save = useSaveCertificate(companyId);
  const { control, register, handleSubmit, getValues, setError, setFocus, setValue, formState: { errors } } = useForm<Fields>({
    defaultValues: {
      scope: certificate?.scope ?? (activeScopes.length === 1 ? activeScopes[0] : ''),
      name: previous?.name ?? '', number: previous?.number ?? '', issuer: previous?.issuer ?? '',
      scopeDescription: previous?.scopeDescription ?? '', validFrom: previous?.validFrom ?? '', validUntil: previous?.validUntil ?? '',
    },
  });
  useEffect(() => {
    if (certificate) return;
    const value = getValues('scope');
    if (!value || !activeScopes.includes(value)) setValue('scope', activeScopes.length === 1 ? activeScopes[0] : '');
  }, [certificate?.id, scopesKey, getValues, setValue]);
  const scopeId = useId();
  const trim = (value: string) => value.trim();

  const busy = actions.busy || save.isPending;
  const edited = useRef(new Set<string>());

  function applyResult(result: ExtractionResult, overwrite: boolean) {
    for (const field of Object.keys(fieldMessages) as (keyof ExtractionResult)[]) {
      if (!overwrite && edited.current.has(field)) continue;
      setValue(field, result[field] ?? '', { shouldValidate: true });
    }
    if (overwrite) edited.current.clear();
  }

  async function read() {
    if (busy) return;
    const next = await actions.extract(pdf, setPdf);
    if (next) setPdf(next);
  }

  const submit = handleSubmit(async (values, event) => {
    if (busy || replacing) return;
    const scope = certificate?.scope ?? values.scope;
    if (!scope || !certificate && !activeScopes.includes(scope)) {
      setError('scope', { message: 'Chọn phạm vi thuộc gói công ty đang bật.' }, { shouldFocus: true }); return;
    }
    const status = (event?.nativeEvent as SubmitEvent).submitter?.getAttribute('value') === 'SUBMITTED' ? 'SUBMITTED' : 'DRAFT';
    const session = getSessionVersion();
    const fileId = await actions.verify(pdf, setPdf);
    if (!fileId || session !== getSessionVersion()) return;
    try {
      await save.mutateAsync({
        id: certificate?.id,
        input: { ...values, scope, number: values.number || undefined, validUntil: values.validUntil || undefined, fileId, status },
      });
      if (session !== getSessionVersion()) return;
      useUiStore.getState().toastSuccess(status === 'DRAFT' ? 'Đã lưu bản nháp chứng chỉ.' : 'Đã gửi chứng chỉ để duyệt.');
      forgetExtraction(companyId, pdf.jobId);
      onSaved();
    } catch (err) {
      if (session !== getSessionVersion()) return;
      const problem = parseApiError(err);
      if (problem.status === 400) {
        const keys = (['scope', ...Object.keys(fieldMessages)] as (keyof Fields)[]).filter((key) => problem.fieldErrors[key]);
        keys.forEach((key) => setError(key, { message: key === 'scope' ? 'Vui lòng kiểm tra phạm vi chứng nhận.' : fieldMessages[key] }));
        if (keys.length) {
          requestAnimationFrame(() => setFocus(keys[0]));
          return;
        }
      }
      if (problem.status === 422 && problem.detail.includes('validUntil')) {
        setError('validUntil', { message: 'Ngày hết hiệu lực không được trước ngày bắt đầu.' });
        return;
      }
      useUiStore.getState().toastError(problem.status === 400 ? 'Thông tin chứng chỉ không hợp lệ.'
        : problem.status === 429 ? 'Bạn thao tác quá nhanh. Vui lòng thử lại sau.'
        : problem.status === 403 ? 'Bạn không có quyền gửi chứng nhận.'
        : problem.status === 409 ? 'Chứng chỉ đã bị thu hồi hoặc có phiên bản chưa xét duyệt.'
        : problem.status === 404 ? 'Không tìm thấy chứng chỉ hoặc tệp PDF.'
        : problem.status === 422 && problem.detail.includes('bundle enabled') ? 'Công ty cần bật gói chức năng tương ứng với phạm vi chứng nhận. Vui lòng kiểm tra lại.'
        : problem.status === 422 ? 'Tệp PDF không còn khả dụng. Vui lòng thay tệp khác.'
        : 'Không lưu được chứng chỉ. Vui lòng thử lại.');
    }
  });

  return <>
    <form noValidate onSubmit={submit} onChange={(e) => edited.current.add(e.target.name)}>
      <header className="mb-8 flex flex-wrap items-center justify-between gap-4">
        <div className="min-w-0">
          <h1 className="text-3xl font-bold">{previous ? 'Tạo phiên bản mới' : pdf.jobId ? 'Đối chiếu kết quả AI' : 'Thêm chứng chỉ'}</h1>
          <p className="mt-3 text-[15px] text-on-surface-variant">Đối chiếu thông tin với PDF gốc trước khi gửi duyệt.</p>
        </div>
        <div className="flex flex-wrap gap-3">
          <Button disabled={busy} variant="secondary" onClick={onClose}>Hủy</Button>
          <Button type="submit" value="DRAFT" disabled={busy || !certificate && !activeScopes.length} loading={save.isPending && save.variables.input.status === 'DRAFT'}
            className="min-h-11 sm:w-[181px]">Lưu nháp</Button>
        </div>
      </header>
      <div className="grid items-start gap-6 md:grid-cols-[minmax(0,514fr)_minmax(0,580fr)]">
        <section className="min-w-0 overflow-hidden rounded-md border border-outline-variant bg-surface-container-high">
          <div className="flex min-h-14 items-center gap-3 bg-inverse-surface px-5 py-3 text-[15px] text-white">
            <span className="flex-1 truncate" title={pdf.file?.name}>{pdf.file?.name ?? 'PDF chứng chỉ'}</span>
            <button type="button" className="shrink-0 text-sm font-semibold text-primary hover:underline" disabled={busy}
              onClick={() => setReplacing(true)}>Đổi PDF</button>
          </div>
          {pdf.file ? <PdfContent file={pdf.file} verified={!!pdf.fileId} />
            : pdf.fileId && <RestoredPdf companyId={companyId} fileId={pdf.fileId} />}
        </section>
        <section className="min-w-0 rounded-md border border-outline-variant bg-white p-4 sm:p-6">
          <h2 className="mb-6 text-[19px] font-bold">Thông tin chứng chỉ</h2>
          {pdf.jobId && pdf.fileId ?
            <ExtractionPanel key={pdf.jobId} companyId={companyId} jobId={pdf.jobId} fileId={pdf.fileId}
              disabled={busy || replacing} onApply={applyResult} onRetry={() => void read()} />
            : <Button variant="secondary" disabled={busy} className="mb-5" onClick={() => void read()}>Đọc bằng AI</Button>}
          {actions.busy && <p role="status" className="mb-4 text-sm text-on-surface-variant">Đang xử lý tệp PDF…</p>}
          <fieldset disabled={busy} className="grid min-w-0 gap-5">
            {certificate ? <Input label="Phạm vi chứng nhận" readOnly value={certificateScopeLabels[certificate.scope] ?? 'Chưa xác định'} hint="Phạm vi được giữ nguyên khi tạo phiên bản mới." error={errors.scope?.message} />
              : <Select label="Phạm vi chứng nhận" required placeholder="Chọn phạm vi chứng nhận" disabled={!activeScopes.length}
                options={activeScopes.map((value) => ({ value, label: certificateScopeLabels[value] }))}
                hint={!activeScopes.length ? 'Công ty cần bật một gói chức năng để tạo chứng nhận.' : undefined} error={errors.scope?.message}
                {...register('scope', { required: 'Vui lòng chọn phạm vi chứng nhận.', validate: (value) => !!value && activeScopes.includes(value) || 'Chọn phạm vi thuộc gói công ty đang bật.' })} />}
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
              <Controller name={'validFrom'} control={control} rules={{ required: 'Vui lòng chọn ngày bắt đầu hiệu lực.', deps: 'validUntil' }} render={({ field }) => <DatePicker {...field} label="Hiệu lực từ" required error={errors.validFrom?.message} />} />
              <Controller name={'validUntil'} control={control} rules={{ validate: (end) => !end || end >= getValues('validFrom') || 'Ngày hết hiệu lực không được trước ngày bắt đầu.' }} render={({ field }) => <DatePicker {...field} label="Đến ngày (nếu có)" error={errors.validUntil?.message} />} />
            </div>
            <Button type="submit" value="SUBMITTED" className="mt-4 min-h-11 w-full"
              disabled={!certificate && !activeScopes.length}
              loading={save.isPending && save.variables.input.status === 'SUBMITTED'}>Gửi duyệt</Button>
          </fieldset>
        </section>
      </div>
    </form>
    {replacing && <PdfUploadDialog companyId={companyId} title="Đổi PDF" replacing onClose={() => setReplacing(false)}
      onContinue={(next) => {
        forgetExtraction(companyId, pdf.jobId);
        setPdf(next);
        setReplacing(false);
      }} />}
  </>;
}
