import { useUiStore } from '@core/ui/ui.store';
import { useWorkspaceList } from '@features/workspaces';
import { Button, DateTimePicker, Input, Select } from '@shared/components';
import { ChevronDown, Search } from 'lucide-react';
import { useEffect, useId, useState } from 'react';
import { Controller, useForm, type FieldErrors } from 'react-hook-form';
import type { AuditFilter } from '../types';
import { auditActionOptions, auditEntityOptions } from './auditLabels';

const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const emptyFilter: AuditFilter = { q: '', entityType: '', action: '', workspaceId: '', companyId: '', actorUserId: '', entityId: '', from: '', to: '' };
const idLabels = { companyId: 'Mã công ty (UUID)', workspaceId: 'Mã không gian (UUID)', actorUserId: 'Người thao tác (UUID)', entityId: 'Mã bản ghi (UUID)' };

export function AuditFilters({ companyId, onApply }: { companyId?: string; onApply: (filter: AuditFilter) => void }) {
  const panelId = useId(), [advanced, setAdvanced] = useState(false);
  const workspaces = useWorkspaceList(companyId ?? '');
  const { control, register, handleSubmit, reset, setError, setValue, setFocus, watch, formState: { errors } } = useForm<AuditFilter>({ defaultValues: emptyFilter });
  const entityType = watch('entityType') ?? '';
  const entityField = register('entityType');
  const uuidFields = companyId ? ['actorUserId', 'entityId'] as const : ['companyId', 'workspaceId', 'actorUserId', 'entityId'] as const;
  useEffect(() => {
    if (workspaces.error) useUiStore.getState().toastError('Không tải được danh sách không gian để lọc nhật ký.');
  }, [workspaces.error]);
  const invalid = (fields: FieldErrors<AuditFilter>) => {
    const field = uuidFields.find((key) => fields[key]);
    if (field) { setAdvanced(true); requestAnimationFrame(() => setFocus(field)); }
  };
  const submit = handleSubmit((values) => {
    if (values.from && values.to && new Date(values.from) > new Date(values.to)) {
      setError('to', { message: 'Thời gian kết thúc phải sau hoặc bằng thời gian bắt đầu.' }, { shouldFocus: true });
      return;
    }
    const next = Object.fromEntries(Object.entries(values).filter(([, value]) => value?.trim()).map(([key, value]) =>
      [key, key === 'from' || key === 'to' ? new Date(value!).toISOString() : value!.trim()]));
    if (companyId) delete next.companyId;
    onApply(next);
  }, invalid);
  return <form aria-label="Bộ lọc nhật ký" onSubmit={submit} noValidate className="mb-6 rounded-md border border-outline-variant bg-surface-container-low p-4 sm:p-6">
    <div className="grid min-w-0 gap-4 md:grid-cols-2 xl:grid-cols-12">
      <div className="md:col-span-2 xl:col-span-6">
        <Input label="Tìm kiếm" type="search" maxLength={100} placeholder="Tìm tên, email người thao tác hoặc mã UUID"
          {...register('q', { maxLength: { value: 100, message: 'Từ khóa tối đa 100 ký tự.' } })} error={errors.q?.message} />
      </div>
      <div className="xl:col-span-3">
        <Select label="Loại đối tượng" placeholder="" {...entityField} onChange={(event) => { void entityField.onChange(event); setValue('action', ''); }}
          options={[{ value: '', label: 'Tất cả loại đối tượng' }, ...auditEntityOptions(Boolean(companyId))]} />
      </div>
      <div className="xl:col-span-3">
        <Select label="Hành động" placeholder="" {...register('action')}
          options={[{ value: '', label: 'Tất cả hành động' }, ...auditActionOptions(entityType, Boolean(companyId))]} />
      </div>
      {companyId && <div className="md:col-span-2 xl:col-span-6">
        <Select label="Không gian làm việc" placeholder="" {...register('workspaceId')} disabled={workspaces.isPending}
          hint={workspaces.isPending ? 'Đang tải danh sách không gian…' : workspaces.isError ? 'Chưa tải được danh sách không gian.' : undefined}
          options={[{ value: '', label: 'Tất cả không gian' }, ...(workspaces.data ?? []).map((item) => ({ value: item.id, label: item.name }))]} />
        {workspaces.isError && <Button variant="secondary" className="mt-2" onClick={() => void workspaces.refetch()}>Tải lại không gian</Button>}
      </div>}
      <div className={companyId ? 'xl:col-span-3' : 'xl:col-span-6'}>
        <Controller name={'from'} control={control} rules={{ validate: (value) => !value || Number.isFinite(Date.parse(value)) || 'Thời điểm không hợp lệ.' }} render={({ field }) => <DateTimePicker {...field} label="Từ thời điểm" error={errors.from?.message} />} />
      </div>
      <div className={companyId ? 'xl:col-span-3' : 'xl:col-span-6'}>
        <Controller name={'to'} control={control} rules={{ validate: (value) => !value || Number.isFinite(Date.parse(value)) || 'Thời điểm không hợp lệ.' }} render={({ field }) => <DateTimePicker {...field} label="Đến thời điểm" error={errors.to?.message} />} />
      </div>
    </div>
    <div className="mt-5 flex flex-wrap items-center justify-between gap-3">
      <button type="button" aria-expanded={advanced} aria-controls={panelId} onClick={() => setAdvanced(!advanced)}
        className="inline-flex min-h-11 items-center gap-2 text-left text-sm font-semibold text-on-surface-variant hover:text-link">
        Lọc nâng cao theo mã UUID<ChevronDown size={16} aria-hidden="true" className={advanced ? 'rotate-180' : ''} />
      </button>
      <div className="flex flex-wrap gap-3">
        <Button variant="secondary" onClick={() => { reset(emptyFilter); setAdvanced(false); onApply({}); }}>Xóa bộ lọc</Button>
        <Button type="submit"><Search size={16} aria-hidden="true" />Áp dụng bộ lọc</Button>
      </div>
    </div>
    <div id={panelId} hidden={!advanced} className="mt-5 border-t border-outline-variant pt-5">
      <div className="grid min-w-0 gap-4 md:grid-cols-2">
        {uuidFields.map((field) => <Input key={field} label={idLabels[field]} placeholder="Nhập UUID khi cần tra cứu chính xác"
          {...register(field, { setValueAs: (value: string) => value.trim().toLowerCase(), validate: (value) => !value || uuid.test(value) || 'Vui lòng nhập UUID hợp lệ.' })} error={errors[field]?.message} />)}
      </div>
    </div>
  </form>;
}
