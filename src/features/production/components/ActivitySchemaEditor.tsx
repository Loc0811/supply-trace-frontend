import { parseApiError } from '@core/api/problem';
import { useUiStore } from '@core/ui/ui.store';
import { Badge, Button, FormField, Input, Pagination, Select, Table } from '@shared/components';
import { controlClassName } from '@shared/components/formStyles';
import { IconButton } from '@shared/components/IconButton';
import { formatDateTime } from '@shared/utils/format';
import { Eye, Pencil, Plus } from 'lucide-react';
import { useEffect, useId, useRef, useState, type ReactNode } from 'react';
import { useForm } from 'react-hook-form';
import { useActivityVersions } from '../api/activityTypes.api';
import { activityFieldTypes, type ActivityField, type ActivityType, type ActivityTypeVersion } from '../types';

const fieldOptions = Object.entries(activityFieldTypes).map(([value, label]) => ({ value, label }));
const maxFields = 20;
const outlineButton = 'min-h-11 rounded-md border border-outline-variant bg-white! enabled:hover:bg-surface!';

function EditorDialog({ title, children, close, wide = false }: { title: string; children: ReactNode; close: () => void; wide?: boolean }) {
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
  return <dialog ref={dialog} aria-labelledby={titleId} onCancel={(event) => { event.preventDefault(); close(); }}
    className={`m-auto max-h-[90dvh] w-[calc(100%-2rem)] overflow-y-auto rounded-md border border-outline-variant bg-white p-5 text-on-surface backdrop:bg-inverse-surface/60 sm:p-7 ${wide ? 'max-w-3xl' : 'max-w-xl'}`}>
    <h2 id={titleId} className="mb-6 text-xl font-bold">{title}</h2>
    {children}
  </dialog>;
}

type FieldValues = Omit<ActivityField, 'options'> & { options: string };
const lines = (text: string) => text.split('\n').map((line) => line.trim()).filter(Boolean);

function FieldForm({ field, fields, apply, close, remove }: {
  field?: ActivityField;
  fields: ActivityField[];
  apply: (item: ActivityField) => void;
  close: () => void;
  remove: () => void;
}) {
  const optionsId = useId();
  const { register, handleSubmit, watch, formState: { errors } } = useForm<FieldValues>({
    defaultValues: { type: 'string', ...field, options: field?.options?.join('\n') ?? '' },
  });
  const type = watch('type');
  return <EditorDialog title={field ? 'Chỉnh sửa trường' : 'Thêm trường'} close={close}>
    <form noValidate className="grid gap-5" onSubmit={handleSubmit(({ key, label, type, required, publicTrace, options }) =>
      apply({ key, label, type, required, publicTrace, ...(type === 'enum' ? { options: lines(options) } : {}) }))}>
      <Input label="Tên trường" required maxLength={150} error={errors.label?.message} placeholder="Ví dụ: Khối lượng"
        {...register('label', { setValueAs: (s: string) => s.trim(), required: 'Vui lòng nhập tên trường.' })} />
      <Input label="Khóa trường" required maxLength={50} error={errors.key?.message} placeholder="khoi_luong"
        hint="Bắt đầu bằng chữ thường a–z, chỉ gồm chữ thường, số và dấu gạch dưới."
        {...register('key', {
          setValueAs: (s: string) => s.trim(), required: 'Vui lòng nhập khóa trường.',
          pattern: { value: /^[a-z][a-z0-9_]{0,49}$/, message: 'Khóa trường không hợp lệ.' },
          validate: (key) => !fields.some((item) => item !== field && item.key === key) || 'Khóa trường đã tồn tại.',
        })} />
      <Select label="Kiểu dữ liệu" options={fieldOptions} placeholder="" required {...register('type')} />
      {type === 'enum' && <FormField id={optionsId} label="Các lựa chọn" required error={errors.options?.message}
        hint="Mỗi dòng một lựa chọn, tối đa 50 lựa chọn và 200 ký tự mỗi dòng.">
        <textarea id={optionsId} rows={4} className={controlClassName} aria-invalid={!!errors.options}
          aria-describedby={`${optionsId}-hint${errors.options ? ' ' + optionsId + '-error' : ''}`}
          {...register('options', { validate: (value) => {
            const options = lines(value);
            if (!options.length || options.length > 50) return 'Vui lòng nhập từ 1 đến 50 lựa chọn.';
            if (options.some((item) => item.length > 200)) return 'Mỗi lựa chọn chỉ được dài tối đa 200 ký tự.';
            return new Set(options).size === options.length || 'Các lựa chọn không được trùng nhau.';
          } })} />
      </FormField>}
      <div className="flex flex-wrap gap-x-6 gap-y-3 text-sm font-medium">
        <label className="flex items-center gap-2"><input type="checkbox" className="size-4 accent-link" {...register('required')} />Bắt buộc</label>
        <label className="flex items-center gap-2"><input type="checkbox" className="size-4 accent-link" {...register('publicTrace')} />Công khai khi truy xuất QR</label>
      </div>
      <footer className="mt-2 flex flex-wrap items-center justify-end gap-3">
        {field && <button type="button" className="mr-auto py-2 text-sm font-semibold text-error hover:underline" onClick={remove}>Xóa trường</button>}
        <Button variant="secondary" onClick={close}>Hủy</Button>
        <Button type="submit">{field ? 'Áp dụng' : 'Thêm vào mẫu'}</Button>
      </footer>
    </form>
  </EditorDialog>;
}

export function ActivityVersionHistory({ companyId, typeId, latestVersionNumber, close }: {
  companyId: string; typeId: string; latestVersionNumber: number; close: () => void;
}) {
  const [page, setPage] = useState(0), [expanded, setExpanded] = useState<string>();
  const query = useActivityVersions(companyId, typeId, page);
  const forbidden = query.isError && parseApiError(query.error).status === 403;
  useEffect(() => {
    if (query.error) useUiStore.getState().toastError(forbidden ? 'Bạn không có quyền xem lịch sử.' : 'Không tải được lịch sử phiên bản.');
  }, [query.error, forbidden]);
  const details = query.data?.content.find((version) => version.id === expanded);
  return <EditorDialog wide title="Lịch sử phiên bản" close={close}>
    <Table<ActivityTypeVersion> caption="Lịch sử phiên bản mẫu hoạt động" dataSource={query.data?.content ?? []}
      rowKey={(version) => version.id} loading={query.isPending}
      error={query.isError ? (forbidden ? 'Bạn không có quyền xem mục này.' : 'Chưa tải được lịch sử phiên bản.') : undefined}
      onRetry={forbidden ? undefined : () => void query.refetch()} emptyText="Chưa có phiên bản."
      columns={[
        { key: 'version', title: 'Phiên bản', className: 'min-w-32', render: (v) => <div className="grid justify-items-start gap-1">
          <strong>Phiên bản {String(v.versionNumber).padStart(2, '0')}</strong>
          {v.versionNumber === latestVersionNumber && <Badge size="sm" variant="warning">Hiện tại</Badge>}
        </div> },
        { key: 'date', title: 'Thời điểm tạo', className: 'min-w-32', render: (v) => formatDateTime(v.createdAt) },
        { key: 'count', title: 'Số trường', render: (v) => v.fieldSchema.fields.length },
        { key: 'fields', title: 'Các trường dữ liệu', className: 'min-w-40', render: (v) => <p className="line-clamp-3 wrap-anywhere">{v.fieldSchema.fields.map(f => f.label).join(', ') || 'Không có trường dữ liệu'}</p> },
        { key: 'action', title: 'Thao tác', render: (v) => <IconButton label={expanded === v.id ? 'Thu gọn cấu hình phiên bản' : 'Xem chi tiết phiên bản'}
          aria-expanded={expanded === v.id} aria-controls="activity-version-details" onClick={() => setExpanded(expanded === v.id ? undefined : v.id)}><Eye aria-hidden="true" /></IconButton> },
      ]} />
    {details && <section id="activity-version-details" className="mt-5 rounded-md border border-outline-variant bg-surface p-4">
      <h3 className="mb-3 font-semibold">Cấu hình phiên bản {String(details.versionNumber).padStart(2, '0')}</h3>
      <ul className="divide-y divide-outline-variant text-sm">{details.fieldSchema.fields.map(field => <li key={field.key} className="space-y-1 py-3">
        <p className="font-semibold wrap-anywhere">{field.label} <code className="font-normal text-on-surface-variant">({field.key})</code></p>
        <p>{activityFieldTypes[field.type]} • {field.required ? 'Bắt buộc' : 'Không bắt buộc'} • {field.publicTrace ? 'Công khai QR' : 'Nội bộ'}</p>
        {!!field.options?.length && <p className="wrap-anywhere">Lựa chọn: {field.options.join(', ')}</p>}
      </li>)}</ul>
      {!details.fieldSchema.fields.length && <p className="text-sm text-on-surface-variant">Phiên bản này không có trường dữ liệu.</p>}
    </section>}
    <Pagination page={page} totalPages={query.data?.totalPages ?? 0} onPageChange={(next) => { setExpanded(undefined); setPage(next); }} />
    <footer className="mt-6 flex justify-end"><Button variant="secondary" onClick={close}>Đóng</Button></footer>
  </EditorDialog>;
}

interface Props {
  activity: ActivityType;
  fields: ActivityField[];
  onChange: (fields: ActivityField[]) => void;
  saveVersion: boolean;
  renamed: boolean;
  busy: boolean;
  readOnly?: boolean;
}

export function ActivitySchemaEditor({ activity, fields, onChange, saveVersion, renamed, busy, readOnly = false }: Props) {
  const [editing, setEditing] = useState<number | null>(null);
  const locked = busy || readOnly || activity.status !== 'ACTIVE';
  const close = () => setEditing(null);

  return <>
    <h3 className="mt-9 mb-7 px-4 text-lg font-bold sm:px-6">Các trường trong biểu mẫu</h3>
    <Table caption="Các trường trong biểu mẫu" dataSource={fields} rowKey={(field) => field.key}
      className="[&>div]:rounded-none [&>div]:border-x-0 [&_thead]:bg-surface-container-high"
      emptyText="Chưa có trường nào trong biểu mẫu."
      columns={[
        { key: 'label', title: 'Tên trường', className: 'w-[36%] min-w-40 wrap-anywhere', render: (field) => <>
          <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
            <span className="font-medium">{field.label}</span>
            <Badge size="sm" variant={field.publicTrace ? 'warning' : 'neutral'} className="whitespace-nowrap">
              {field.publicTrace ? 'Công khai QR' : 'Nội bộ'}
            </Badge>
          </div>
          <code className="mt-1 block text-xs text-on-surface-variant">{field.key}</code>
        </> },
        { key: 'type', title: 'Kiểu dữ liệu', className: 'w-1/4 min-w-28', render: (field) => activityFieldTypes[field.type] },
        { key: 'required', title: 'Bắt buộc', className: 'whitespace-nowrap', render: (field) => field.required ? 'Có' : 'Không' },
        { key: 'edit', title: 'Thao tác', render: (_, index) => readOnly ? '—' : <IconButton label={"Chỉnh sửa"} variant={'neutral'} type="button" disabled={locked} onClick={() => setEditing(index)}><Pencil aria-hidden="true" /></IconButton> },
      ]} />
    {!readOnly && <div className="mt-8 px-4 sm:px-6">
      <Button variant="secondary" disabled={locked || fields.length >= maxFields} className={`${outlineButton} w-full`} onClick={() => setEditing(fields.length)}>
        <Plus size={16} aria-hidden="true" />Thêm trường
      </Button>
      {fields.length >= maxFields && <p role="status" className="mt-2 text-sm text-on-surface-variant">Đã đạt giới hạn 20 trường.</p>}
      <p className="my-6 text-sm text-on-surface-variant">Nhật ký cũ giữ nguyên mẫu tại thời điểm tạo.</p>
      <footer className="flex justify-end">
        <Button type="submit" form="activity-type" className="min-h-11" disabled={!saveVersion && !renamed} loading={busy}>
          {renamed && !saveVersion ? 'Lưu tên hoạt động' : 'Lưu phiên bản mới'}
        </Button>
      </footer>
    </div>}
    {editing !== null && <FieldForm field={fields[editing]} fields={fields} close={close}
      apply={(field) => {
        const next = [...fields];
        next[editing] = field;
        onChange(next);
        close();
      }}
      remove={() => { onChange(fields.filter((_, index) => index !== editing)); close(); }} />}
  </>;
}
