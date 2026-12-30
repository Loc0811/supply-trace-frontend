import { useEffect, useId, useRef, useState, type ReactNode } from 'react';
import { useForm } from 'react-hook-form';
import { Plus } from 'lucide-react';
import { parseApiError } from '@core/api/problem';
import { useUiStore } from '@core/ui/ui.store';
import { Badge, Button, FormField, Input, LoadingSpinner, Select, Table } from '@shared/components';
import { controlClassName } from '@shared/components/formStyles';
import { useActivityVersion } from '../api/activityTypes.api';
import { activityFieldTypes, type ActivityField, type ActivityType } from '../types';

const fieldOptions = Object.entries(activityFieldTypes).map(([value, label]) => ({ value, label }));
const maxFields = 20;
const outlineButton = 'min-h-11 rounded-md border border-outline-variant bg-white! enabled:hover:bg-surface!';

function EditorDialog({ title, children, close }: { title: string; children: ReactNode; close: () => void }) {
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
    className="m-auto max-h-[90dvh] w-[calc(100%-2rem)] max-w-xl overflow-y-auto rounded-md border border-outline-variant bg-white p-5 text-on-surface backdrop:bg-inverse-surface/60 sm:p-7">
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

function VersionHistory({ companyId, typeId, close }: { companyId: string; typeId: string; close: () => void }) {
  const [page, setPage] = useState(0);
  const query = useActivityVersion(companyId, typeId, page);
  const version = query.data?.content[0];
  const forbidden = query.isError && parseApiError(query.error).status === 403;
  useEffect(() => {
    if (query.error) useUiStore.getState().toastError(forbidden ? 'Bạn không có quyền xem lịch sử.' : 'Không tải được phiên bản.');
  }, [query.error, forbidden]);
  return <EditorDialog title="Lịch sử phiên bản" close={close}>
    {query.isPending ? <LoadingSpinner /> : query.isError ? <div className="text-sm text-on-surface-variant">
      {forbidden ? 'Bạn không có quyền xem mục này.' : <Button variant="secondary" onClick={() => void query.refetch()}>Thử lại</Button>}
    </div> : version ? <>
      <p className="font-bold">Phiên bản {version.versionNumber} · {new Date(version.createdAt).toLocaleString('vi-VN')}</p>
      <ul className="my-4 divide-y divide-outline-variant border-y border-outline-variant text-sm">
        {version.fieldSchema.fields.map((field) => <li className="space-y-1 py-3 wrap-anywhere" key={field.key}>
          <strong>{field.label}</strong> ({field.key})
          <p>{activityFieldTypes[field.type]} · {field.required ? 'Bắt buộc' : 'Không bắt buộc'} · {field.publicTrace ? 'Công khai trên QR' : 'Nội bộ'}</p>
          {field.options && <p className="text-on-surface-variant">{field.options.join(' / ')}</p>}
        </li>)}
      </ul>
      {!version.fieldSchema.fields.length && <p className="text-sm text-on-surface-variant">Phiên bản này không có trường dữ liệu.</p>}
    </> : <p>Không tìm thấy phiên bản.</p>}
    <footer className="mt-6 flex flex-wrap gap-2">
      <Button variant="secondary" disabled={page === 0} onClick={() => setPage(page - 1)}>Mới hơn</Button>
      <Button variant="secondary" disabled={page + 1 >= (query.data?.totalPages ?? 0)} onClick={() => setPage(page + 1)}>Cũ hơn</Button>
      <Button className="ml-auto" onClick={close}>Đóng</Button>
    </footer>
  </EditorDialog>;
}

interface Props {
  companyId: string;
  activity: ActivityType;
  fields: ActivityField[];
  onChange: (fields: ActivityField[]) => void;
  hasVersion: boolean;
  saveVersion: boolean;
  renamed: boolean;
  busy: boolean;
}

export function ActivitySchemaEditor({ companyId, activity, fields, onChange, hasVersion, saveVersion, renamed, busy }: Props) {
  const [editing, setEditing] = useState<number | null>(null);
  const [history, setHistory] = useState(false);
  const locked = busy || activity.status !== 'ACTIVE';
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
        { key: 'edit', title: 'Thao tác', render: (_, index) => <button type="button" disabled={locked} onClick={() => setEditing(index)}
          className="py-2 font-semibold whitespace-nowrap text-link enabled:hover:underline disabled:opacity-50">Chỉnh sửa</button> },
      ]} />
    <div className="mt-8 px-4 sm:px-6">
      <Button variant="secondary" disabled={locked || fields.length >= maxFields} className={`${outlineButton} w-full`} onClick={() => setEditing(fields.length)}>
        <Plus size={16} aria-hidden="true" />Thêm trường
      </Button>
      {fields.length >= maxFields && <p role="status" className="mt-2 text-sm text-on-surface-variant">Đã đạt giới hạn 20 trường.</p>}
      <p className="my-6 text-sm text-on-surface-variant">Nhật ký cũ giữ nguyên mẫu tại thời điểm tạo.</p>
      <footer className="grid gap-4 sm:grid-cols-[2fr_3fr]">
        <Button variant="secondary" className={outlineButton} disabled={!hasVersion || busy} onClick={() => setHistory(true)}>Xem lịch sử phiên bản</Button>
        <Button type="submit" form="activity-type" className="min-h-11" disabled={!saveVersion && !renamed} loading={busy}>
          {renamed && !saveVersion ? 'Lưu tên hoạt động' : 'Lưu phiên bản mới'}
        </Button>
      </footer>
    </div>
    {editing !== null && <FieldForm field={fields[editing]} fields={fields} close={close}
      apply={(field) => {
        const next = [...fields];
        next[editing] = field;
        onChange(next);
        close();
      }}
      remove={() => { onChange(fields.filter((_, index) => index !== editing)); close(); }} />}
    {history && <VersionHistory companyId={companyId} typeId={activity.id} close={() => setHistory(false)} />}
  </>;
}
