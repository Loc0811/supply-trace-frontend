import { useEffect, useState, type FormEvent } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Link } from 'react-router-dom';
import { Paperclip, X } from 'lucide-react';
import { parseApiError } from '@core/api/problem';
import { getSessionVersion } from '@core/api/tokens';
import { uploadCompanyFile } from '@core/api/upload';
import { useUiStore } from '@core/ui/ui.store';
import { Button, FormField, Input, LoadingSpinner, Select } from '@shared/components';
import { controlClassName } from '@shared/components/formStyles';
import { formatFileSize } from '@shared/utils/format';
import { journalVersions, useJournalMutation } from '../api/journals.api';
import type { ActivityField, ActivityType, CycleView, JournalData, JournalInput, JournalView } from '../types';

interface Props {
  companyId: string;
  cycle: CycleView;
  locationName: string;
  activities: ActivityType[];
  journal?: JournalView;
  initialTypeId?: string;
  onClose: () => void;
  onSaved: (journal: JournalView) => void;
}

interface Evidence { id: string; name: string }

function localTime(timestamp?: string) {
  const date = timestamp ? new Date(timestamp) : new Date();
  return new Date(date.getTime() - date.getTimezoneOffset() * 60_000).toISOString().slice(0, 16);
}

function inputError(file: File) {
  if (!file.size || file.name.length > 255) return 'Tệp phải có nội dung và tên không quá 255 ký tự.';
  if (file.type === 'application/pdf') return file.size > 10 * 1024 ** 2 ? 'Tệp PDF không được vượt quá 10 MB.' : '';
  if (!['image/png', 'image/jpeg', 'image/webp'].includes(file.type)) return 'Chỉ chấp nhận tệp JPEG, PNG, WebP hoặc PDF.';
  return file.size > 5 * 1024 ** 2 ? 'Ảnh không được vượt quá 5 MB.' : '';
}

function JournalField({ field, value, onChange, error }: {
  field: ActivityField; value: string; onChange: (value: string) => void; error?: string;
}) {
  const id = `journal-${field.key}`;
  const props = { id, label: field.label, required: field.required, value, error };
  const update = (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) => onChange(e.target.value);
  if (field.type === 'enum' || field.type === 'boolean') {
    const options = field.type === 'boolean' ? [{ value: 'true', label: 'Có' }, { value: 'false', label: 'Không' }]
      : (field.options ?? []).map((item) => ({ label: item, value: item }));
    return <Select {...props} placeholder="" options={[{ value: '', label: 'Chọn giá trị' }, ...options]} onChange={update} />;
  }
  if (field.type === 'string') return <FormField id={id} label={field.label} required={field.required} error={error}>
    <textarea id={id} className={controlClassName} rows={3} required={field.required} value={value} onChange={update}
      maxLength={4000} aria-invalid={!!error} aria-describedby={error ? `${id}-error` : undefined} />
  </FormField>;
  return <Input {...props} type={field.type} step={field.type === 'number' ? 'any' : undefined} onChange={update} />;
}

export function DynamicJournalForm({ companyId, cycle, locationName, activities, journal, initialTypeId, onClose, onSaved }: Props) {
  const previous = journal?.latestRevision;
  const active = activities.filter((item) => item.status === 'ACTIVE');
  const [typeId, setTypeId] = useState(initialTypeId ?? (active.length === 1 ? active[0].id : ''));
  const activity = active.find((item) => item.id === typeId);
  const versions = useQuery(journalVersions(companyId, typeId));
  const [versionId, setVersionId] = useState(previous?.activityTypeVersionId ?? '');
  const version = versions.data?.find((item) => item.id === versionId);
  const [occurredAt, setOccurredAt] = useState(() => localTime(previous?.occurredAt));
  const [values, setValues] = useState<JournalData>(previous?.data ?? {});
  const valueFor = (key: string) => Object.hasOwn(values, key) ? String(values[key] ?? '') : '';
  const [reason, setReason] = useState('');
  const [files, setFiles] = useState<Evidence[]>(() =>
    (previous?.fileIds ?? []).map((id, index) => ({ id, name: `Minh chứng ${index + 1}` })));
  const [uploading, setUploading] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const mutation = useJournalMutation(companyId, cycle.id);
  const saving = mutation.isPending && 'input' in mutation.variables ? mutation.variables.input.status : null;
  const busy = uploading || mutation.isPending;
  const canSave = !!activity && !!version && !busy && cycle.status === 'ACTIVE';

  function clearError(key: string) {
    if (errors[key]) setErrors((current) => ({ ...current, [key]: '' }));
  }

  useEffect(() => {
    if (!versionId && versions.data?.length) setVersionId(versions.data[0].id);
  }, [versionId, versions.data]);
  useEffect(() => {
    if (versions.error) useUiStore.getState().toastError('Không tải được phiên bản mẫu hoạt động.');
  }, [versions.error]);

  function changeVersion(id: string) {
    setVersionId(id);
    setValues(id === previous?.activityTypeVersionId ? previous.data : {});
    setErrors({});
  }

  async function attach(batch: File[]) {
    if (!batch.length || busy) return;
    const error = files.length + batch.length > 20 ? 'Mỗi bản ghi chỉ được đính kèm tối đa 20 tệp.' : batch.map(inputError).find(Boolean);
    setErrors((current) => ({ ...current, fileIds: error ?? '' }));
    if (error) return;
    const session = getSessionVersion();
    setUploading(true);
    try {
      for (const file of batch) {
        const verified = await uploadCompanyFile(companyId, file);
        if (session !== getSessionVersion()) return;
        if (verified.status !== 'AVAILABLE') throw new Error();
        setFiles((items) => [...items, { id: verified.id, name: `${file.name} • ${formatFileSize(file.size)}` }]);
      }
    } catch (err) {
      if (session !== getSessionVersion()) return;
      useUiStore.getState().toastError(parseApiError(err).status === 403 ? 'Bạn không có quyền tải tệp lên.'
        : 'Không thể xác minh tệp. Hãy kiểm tra các tệp đã tải và thử lại với tệp còn thiếu.');
    } finally {
      setUploading(false);
    }
  }

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!version || !canSave) return;
    const status = (event.nativeEvent as SubmitEvent).submitter?.getAttribute('value') === 'SUBMITTED' ? 'SUBMITTED' : 'DRAFT';
    const invalid: Record<string, string> = {};
    const data: JournalData = {};
    if (!Number.isFinite(Date.parse(occurredAt))) invalid.occurredAt = 'Vui lòng chọn thời gian hoạt động.';
    if (journal?.publishedRevision && !reason.trim()) invalid.amendmentReason = 'Vui lòng nhập lý do đính chính.';
    for (const field of version.fieldSchema.fields) {
      const raw = valueFor(field.key);
      const key = `data.${field.key}`;
      const control = event.currentTarget.elements.namedItem(`journal-${field.key}`);
      if (control instanceof HTMLInputElement && !control.validity.valid && !control.validity.valueMissing) {
        invalid[key] = 'Giá trị không hợp lệ.';
      } else if (!raw.trim()) {
        if (field.required) invalid[key] = 'Vui lòng nhập hoặc chọn giá trị.';
      } else if (field.type === 'number') {
        if (Number.isFinite(Number(raw))) data[field.key] = Number(raw);
        else invalid[key] = 'Vui lòng nhập số hợp lệ.';
      } else if (field.type === 'boolean') data[field.key] = raw === 'true';
      else data[field.key] = raw;
    }
    setErrors(invalid);
    if (Object.keys(invalid).length) {
      const form = event.currentTarget;
      requestAnimationFrame(() => form.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus());
      return;
    }
    const input: JournalInput = {
      activityTypeVersionId: version.id, status, data, fileIds: files.map((file) => file.id),
      occurredAt: previous && occurredAt === localTime(previous.occurredAt) ? previous.occurredAt : new Date(occurredAt).toISOString(),
      amendmentReason: reason.trim() || undefined,
    };
    const session = getSessionVersion();
    mutation.mutate(journal ? { action: 'revise', journalId: journal.id, input } : { action: 'create', input }, {
      onSuccess: (saved) => { if (session === getSessionVersion()) onSaved(saved); },
      onError: (error) => {
        const { errors } = parseApiError(error);
        setErrors(Object.fromEntries(errors.map(({ field }) =>
          [field.startsWith('fileIds') ? 'fileIds' : field, 'Vui lòng kiểm tra lại giá trị này.'])));
      },
    });
  }

  return <form noValidate onSubmit={save}>
    <header className="mb-8 flex flex-wrap items-center justify-between gap-4">
      <div className="min-w-0">
        <h1 className="text-3xl font-bold wrap-anywhere">{journal ? 'Đính chính nhật ký' : 'Ghi nhật ký'} • {cycle.name}</h1>
        <p className="mt-3 text-[15px] wrap-anywhere text-on-surface-variant">{locationName} / {cycle.name}</p>
      </div>
      <Button type="submit" value="DRAFT" variant="secondary" className="min-h-11 w-full border border-outline-variant bg-white! enabled:hover:bg-surface! sm:w-59"
        disabled={!canSave} loading={saving === 'DRAFT'}>Lưu bản nháp</Button>
    </header>
    <div className="grid items-start gap-6 md:grid-cols-[minmax(0,710fr)_minmax(0,384fr)]">
      <section className="min-w-0 rounded-md border border-outline-variant bg-white p-4 sm:p-6">
        <h2 className="mb-6 text-[19px] font-bold">Thông tin hoạt động</h2>
        <fieldset disabled={busy} className="grid min-w-0 gap-5">
          <div className="grid gap-5 sm:grid-cols-2">
            <Select label="Loại hoạt động" required value={typeId} placeholder="Chọn loại hoạt động"
              options={active.map((item) => ({ value: item.id, label: item.name }))}
              onChange={(e) => { setTypeId(e.target.value); changeVersion(''); }} />
            <Input type="datetime-local" label="Thời gian" required value={occurredAt}
              onChange={(e) => { setOccurredAt(e.target.value); clearError('occurredAt'); }} error={errors.occurredAt} />
          </div>
          {!active.length ? <p className="text-sm text-on-surface-variant">Chưa có loại hoạt động đang sử dụng.</p>
            : !typeId ? null : versions.isPending ? <LoadingSpinner /> : versions.isError
              ? <Button variant="secondary" onClick={() => void versions.refetch()}>Tải lại mẫu</Button>
              : !versions.data.length ? <p className="text-sm text-on-surface-variant">Loại hoạt động chưa có phiên bản. Hãy lưu mẫu trước khi ghi nhật ký.</p>
              : versions.data.length > 1 && <Select label="Phiên bản mẫu" value={versionId} required
                onChange={(e) => changeVersion(e.target.value)}
                options={versions.data.map((item) => ({ value: item.id, label: `Phiên bản ${item.versionNumber}` }))} />}
          {errors.activityTypeVersionId && <p role="alert" className="text-sm text-error">{errors.activityTypeVersionId}</p>}
          {version?.fieldSchema.fields.map((field) => <JournalField key={field.key} field={field}
            value={valueFor(field.key)}
            onChange={(value) => { setValues({ ...values, [field.key]: value }); clearError(`data.${field.key}`); }}
            error={errors[`data.${field.key}`]} />)}
          {errors.data && <p role="alert" className="text-sm text-error">{errors.data}</p>}
          {journal && <Input label="Lý do đính chính" required={!!journal.publishedRevision} maxLength={2000}
            value={reason} onChange={(e) => { setReason(e.target.value); clearError('amendmentReason'); }} error={errors.amendmentReason} />}
          <div className="rounded-md border border-dashed border-control-outline p-4">
            {files.map((file) => <div className="mb-2 flex items-center justify-between gap-2 text-sm" key={file.id}>
              <span className="wrap-anywhere">{file.name}</span>
              <button className="shrink-0 p-2 text-link" type="button" aria-label={`Gỡ ${file.name}`}
                onClick={() => setFiles(files.filter((item) => item.id !== file.id))}><X size={16} /></button>
            </div>)}
            <label className="inline-flex cursor-pointer items-center gap-2 text-sm font-semibold text-link focus-within:outline-2">
              <Paperclip size={16} aria-hidden="true" />{uploading ? 'Đang xác minh tệp…' : 'Thêm tệp minh chứng'}
              <input type="file" multiple className="sr-only" accept="image/jpeg,image/png,image/webp,application/pdf"
                onChange={(event) => { void attach(Array.from(event.target.files ?? [])); event.target.value = ''; }} />
            </label>
            <p className="mt-2 text-xs text-on-surface-variant">Tối đa 20 tệp. Ảnh JPEG, PNG, WebP đến 5 MB hoặc PDF đến 10 MB.</p>
            {errors.fileIds && <p role="alert" className="mt-2 text-sm text-error">{errors.fileIds}</p>}
          </div>
        </fieldset>
        <footer className="mt-7 flex flex-wrap justify-between gap-3">
          <Button variant="secondary" disabled={busy} onClick={onClose}>Hủy</Button>
          <Button type="submit" value="SUBMITTED" className="min-h-11 w-full sm:max-w-[55%]" disabled={!canSave}
            loading={saving === 'SUBMITTED'}>Gửi duyệt</Button>
        </footer>
      </section>
      <aside className="min-w-0 rounded-md border border-outline-variant bg-white p-4 sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-[19px] font-bold">Trước khi gửi duyệt</h2>
          <span className="rounded-md bg-primary-container px-3 py-1 text-[13px] font-bold text-link">Bản nháp</span>
        </div>
        <dl className="my-5 divide-y divide-outline-variant">
          {[
            ['Chu kỳ', cycle.name],
            ['Mẫu áp dụng', version && activity ? `${activity.name} • Bản ${version.versionNumber}` : 'Chưa chọn mẫu'],
            ['Minh chứng', `${files.length} tệp đã xác minh`],
          ].map(([label, value]) => <div key={label} className="py-5">
            <dt className="text-sm text-on-surface-variant">{label}</dt>
            <dd className="mt-2 text-[15px] font-bold wrap-anywhere">{value}</dd>
          </div>)}
        </dl>
        <p className="text-sm leading-6 text-on-surface-variant">Kiểm tra thời gian và nội dung hoạt động trước khi nộp bản ghi cho người duyệt.</p>
        <Link to="/home/supplier/activity-types" target="_blank" rel="noopener" className="mt-5 block text-sm font-semibold text-link hover:underline">Quản lý mẫu hoạt động</Link>
      </aside>
    </div>
  </form>;
}
