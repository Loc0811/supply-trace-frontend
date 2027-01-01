import { useForm } from 'react-hook-form';
import { Input } from '@shared/components/Input';
import { Button } from '@shared/components/Button';
import type { AuditFilter } from '../types';

const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
export function AuditFilters({ companyId, onApply }: { companyId?: string; onApply: (filter: AuditFilter) => void }) {
  const { register, handleSubmit, reset, setError, formState: { errors } } = useForm<AuditFilter>();
  const submit = handleSubmit((values) => {
    if (values.from && values.to && new Date(values.from) > new Date(values.to)) { setError('to', { message: 'Thời gian kết thúc phải sau hoặc bằng thời gian bắt đầu.' }, { shouldFocus: true }); return; }
    onApply(Object.fromEntries(Object.entries(values).filter(([, value]) => Boolean(value)).map(([key, value]) => [key, key === 'from' || key === 'to' ? new Date(value).toISOString() : value])));
  });
  return <form aria-label="Bộ lọc nhật ký" onSubmit={submit} noValidate className="mb-6 rounded-md border border-outline-variant bg-surface-container-low p-4 sm:p-6">
    <div className="grid min-w-0 gap-4 sm:grid-cols-2 xl:grid-cols-4">
      {(['companyId', 'workspaceId', 'actorUserId', 'entityId'] as const).map((field) => <Input key={field} label={{ companyId: 'Mã công ty (UUID)', workspaceId: 'Mã không gian (UUID)', actorUserId: 'Người thao tác (UUID)', entityId: 'Mã bản ghi (UUID)' }[field]} {...(field === 'companyId' && companyId ? { value: companyId, readOnly: true } : register(field, { setValueAs: (value: string) => value.trim().toLowerCase(), validate: (value) => !value || uuid.test(value) || 'Vui lòng nhập UUID hợp lệ.' }))} error={errors[field]?.message} />)}
      <Input label="Hành động" maxLength={100} {...register('action', { setValueAs: (value: string) => value.trim() })} placeholder="VD: COMPANY_CREATED" />
      <Input label="Loại bản ghi" maxLength={100} {...register('entityType', { setValueAs: (value: string) => value.trim() })} placeholder="VD: COMPANY" />
      <Input label="Từ thời điểm" type="datetime-local" {...register('from')} error={errors.from?.message} />
      <Input label="Đến thời điểm" type="datetime-local" {...register('to')} error={errors.to?.message} />
    </div>
    <div className="mt-5 flex flex-wrap gap-3"><Button type="submit">Áp dụng bộ lọc</Button><Button variant="secondary" onClick={() => { reset(); onApply({}); }}>Xóa bộ lọc</Button></div>
  </form>;
}
