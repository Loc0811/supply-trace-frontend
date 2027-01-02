import { useEffect, useId, useRef, useState } from 'react';
import { useForm } from 'react-hook-form';
import { ArrowLeft, ArrowRight } from 'lucide-react';
import { parseApiError } from '@core/api/problem';
import { Button, FormField, Select } from '@shared/components';
import { controlClassName } from '@shared/components/formStyles';
import { useApprovedMappings, useChangeMapping, useMappingTargets } from '../api/mappings.api';
import type { ApproveRequest, MappingDecision, MappingScope, ProductMapping } from '../types';
import { ProductFields, specificationTooLarge, type ProductValues } from './ProductDialog';
import { workspacePayload, WorkspaceSpecifications } from './WorkspaceProductForm';

interface Props extends MappingScope {
  mapping: ProductMapping;
  workspaceName: string;
  canReview: boolean;
  onBack: () => void;
}

export const mappingStatus = {
  PENDING: 'Chờ duyệt', APPROVED: 'Đã duyệt', REJECTED: 'Đã từ chối', DISABLED: 'Đã ngừng',
};

const card = 'min-w-0 rounded-md border border-outline-variant bg-white p-4 wrap-anywhere sm:p-6';
const tag = 'my-8 inline-block rounded-md bg-primary-container px-3 py-1 text-[13px] font-bold text-link';

export function ProductMappingReview({ mapping, workspaceName, canReview, onBack, ...scope }: Props) {
  const title = useRef<HTMLHeadingElement>(null);
  const noteId = useId();
  const change = useChangeMapping(scope);
  const { register, handleSubmit, setError, formState: { errors } } = useForm<{ note: string }>();
  const pending = canReview && mapping.status === 'PENDING';
  const approved = canReview && mapping.status === 'APPROVED';
  const inactive = mapping.supplierProductStatus === 'INACTIVE';
  const { products, units, options } = useMappingTargets(scope, pending);
  const approvedMappings = useApprovedMappings(scope, pending);
  const linkedByTarget = new Map(
    (approvedMappings.data ?? [])
      .filter((m) => m.supplierCompanyId === mapping.supplierCompanyId && m.workspaceProductId)
      .map((m) => [m.workspaceProductId!, m]),
  );
  const selectableOptions = options.map((option) => {
    const existing = linkedByTarget.get(option.value);
    return existing
      ? { ...option, label: `${option.label} • Đã liên kết (${existing.supplierProductCode})`, disabled: true }
      : { ...option, disabled: false };
  });
  const [create, setCreate] = useState(false);
  const [selection, setSelection] = useState(mapping.workspaceProductId ?? '');
  const [targetError, setTargetError] = useState('');
  const targetRef = useRef<HTMLSelectElement>(null);
  const targetId = selectableOptions.some((option) => option.value === selection && !option.disabled) ? selection : '';
  const unitOptions = (units.data ?? []).filter((unit) => unit.active)
    .map((unit) => ({ value: unit.id, label: `${unit.name} (${unit.code})` }));
  const product = useForm<ProductValues>({
    defaultValues: { code: '', name: '', unitId: '', description: '', status: 'ACTIVE', specifications: {} },
  });
  const note = mapping.reviewNote === 'Internal mapping approved by authorized requester.'
    ? 'Liên kết nội bộ được tự động duyệt.' : mapping.reviewNote;

  useEffect(() => { title.current?.focus(); }, []);

  const decide = (decision: MappingDecision) => handleSubmit(async ({ note }) => {
    if (change.isPending) return;
    const review = { id: mapping.id, note: note.trim() || undefined };
    const target: ApproveRequest = {};
    if (decision === 'approve') {
      if (create) {
        if (!(await product.trigger(undefined, { shouldFocus: true }))) return;
        const payload = workspacePayload(product.getValues());
        if (!unitOptions.some((unit) => unit.value === payload.unitId)) {
          product.setError('unitId', { message: 'Vui lòng chọn đơn vị đang hoạt động.' }, { shouldFocus: true });
          return;
        }
        if (specificationTooLarge(payload.specification)) {
          product.setError('description', { message: 'Tổng dung lượng mô tả và thông số không được vượt quá 64 KB.' }, { shouldFocus: true });
          return;
        }
        target.newWorkspaceProduct = payload;
      } else if (targetId) {
        target.workspaceProductId = targetId;
      } else {
        setTargetError('Vui lòng chọn hoặc tạo sản phẩm trong không gian trước khi duyệt.');
        targetRef.current?.focus();
        return;
      }
    }
    change.mutate(decision === 'approve' ? { ...review, decision, ...target } : { ...review, decision }, {
      onSuccess: onBack,
      onError: (error) => {
        const problem = parseApiError(error);
        if (problem.status !== 400) return;
        const fields = problem.fieldErrors;
        if (fields.note) setError('note', { message: 'Ghi chú không hợp lệ. Vui lòng kiểm tra lại.' }, { shouldFocus: true });
        if (fields.workspaceProductId) setTargetError('Vui lòng chọn lại sản phẩm trong không gian.');
        for (const field of ['code', 'name', 'unitId', 'specification'] as const) {
          if (fields[`newWorkspaceProduct.${field}`]) {
            product.setError(field === 'specification' ? 'description' : field, { message: 'Giá trị không hợp lệ. Vui lòng kiểm tra lại.' });
          }
        }
      },
    });
  });
  const loading = (decision: MappingDecision) => change.isPending && change.variables.decision === decision;

  return <>
    <header className="mb-8 flex flex-wrap items-start justify-between gap-4">
      <div>
        <h1 ref={title} tabIndex={-1} className="text-3xl font-bold outline-none">
          {pending ? 'Duyệt liên kết sản phẩm' : 'Chi tiết liên kết sản phẩm'}
        </h1>
        <p className="mt-3 text-[15px] text-on-surface-variant">So sánh đề xuất của nhà cung cấp với danh mục của không gian.</p>
      </div>
      <button type="button" disabled={change.isPending} onClick={onBack}
        className="inline-flex min-h-11 items-center gap-2 text-sm font-semibold text-link hover:underline">
        <ArrowLeft size={18} aria-hidden="true" />Danh sách liên kết
      </button>
    </header>
    <div className="grid items-stretch gap-3.5 lg:grid-cols-[minmax(0,1fr)_auto_minmax(0,1.2fr)] lg:min-h-[315px]">
      <section className={card}>
        <h2 className="text-lg font-bold">{mapping.supplierCompanyName}</h2>
        <span className={tag}>Sản phẩm tại nguồn</span>
        <h3 className="text-2xl font-bold">{mapping.supplierProductName}</h3>
        <p className="mt-3 text-[15px] text-on-surface-variant">{mapping.supplierProductCode}</p>
        <p className="mt-6 text-[15px] whitespace-pre-wrap">{mapping.supplierProductDescription || 'Chưa có mô tả.'}</p>
        {inactive && <p className="mt-4 text-sm text-error">Sản phẩm nguồn đã ngừng hoạt động.</p>}
      </section>
      <ArrowRight aria-hidden="true" className="place-self-center rotate-90 text-link lg:rotate-0" />
      <section className={card}>
        <h2 className="text-lg font-bold">{workspaceName}</h2>
        <span className={tag}>Sản phẩm bên mua</span>
        {pending ? <fieldset disabled={change.isPending} className="@container grid min-w-0 gap-5">
          <legend className="sr-only">Cách liên kết sản phẩm</legend>
          <div className="grid gap-2">
            {['Liên kết sản phẩm có sẵn', 'Tạo sản phẩm mới và liên kết'].map((label, index) => (
              <label key={label} className="flex min-h-11 cursor-pointer items-center gap-3 rounded-md border border-outline-variant px-3 py-2 text-sm font-semibold has-checked:border-primary has-checked:bg-primary-container">
                <input type="radio" name="targetMode" className="size-4 shrink-0 accent-primary" checked={create === (index === 1)}
                  onChange={() => { setCreate(index === 1); setTargetError(''); }} />
                {label}
              </label>
            ))}
          </div>
          {create ? <>
            <ProductFields form={product} units={unitOptions} descriptionLabel="Mô tả" />
            {units.isPending && <p role="status">Đang tải đơn vị tính...</p>}
            {units.isError && <Button variant="secondary" onClick={() => void units.refetch()}>Tải lại đơn vị tính</Button>}
            {units.isSuccess && !unitOptions.length && <p role="status">Chưa có đơn vị tính đang hoạt động.</p>}
            <WorkspaceSpecifications form={product} />
          </> : <>
            <Select label="Sản phẩm trong không gian" required options={selectableOptions} ref={targetRef}
              value={targetId} onChange={(event) => { setSelection(event.target.value); setTargetError(''); }}
              placeholder={products.isPending ? 'Đang tải sản phẩm...' : 'Chọn sản phẩm trong không gian'}
              error={targetError || undefined}
              hint={products.isSuccess && !options.length ? 'Chưa có sản phẩm đang hoạt động. Bạn có thể tạo sản phẩm mới.'
                : products.isSuccess && selection && !targetId ? 'Sản phẩm này đã ngừng hoạt động hoặc đã liên kết với sản phẩm khác của công ty. Vui lòng chọn sản phẩm khác.' : undefined} />
            {products.isError && <Button variant="secondary" onClick={() => void products.refetch()}>Tải lại sản phẩm trong không gian</Button>}
          </>}
        </fieldset> : mapping.workspaceProductId ? <>
          <h3 className="text-2xl font-bold">{mapping.workspaceProductName}</h3>
          <p className="mt-3 text-[15px] text-on-surface-variant">{mapping.workspaceProductCode}</p>
          <p className="mt-6 text-[15px]">Đơn vị đặt hàng • {mapping.unitName} ({mapping.unitCode})</p>
        </> : <p>{mapping.status === 'PENDING' ? 'Chờ chọn khi duyệt' : 'Chưa liên kết sản phẩm.'}</p>}
      </section>
    </div>
    <section className={`mt-6 ${card}`}>
      <h2 className="text-lg font-bold">{pending ? 'Quyết định xét duyệt' : mappingStatus[mapping.status]}</h2>
      {note && <p className="mt-4 text-sm whitespace-pre-wrap">Ghi chú • {note}</p>}
      {(pending || approved) && <div className="mt-7">
        <FormField id={noteId} label="Ghi chú cho nhà cung cấp" error={errors.note?.message}>
          <textarea id={noteId} className={`${controlClassName} min-h-20`} placeholder="Nhập ghi chú (không bắt buộc)"
            disabled={change.isPending} aria-invalid={!!errors.note} aria-describedby={errors.note && `${noteId}-error`}
            {...register('note', { maxLength: { value: 2000, message: 'Ghi chú tối đa 2.000 ký tự.' } })} />
        </FormField>
        <div className="mt-6 flex flex-wrap items-center gap-3">
          <p className="mr-auto text-sm text-on-surface-variant">
            {approved ? 'Sau khi ngừng, nhà cung cấp có thể gửi lại đề xuất liên kết.'
              : inactive ? 'Chỉ có thể duyệt khi sản phẩm nguồn đang hoạt động.' : 'Liên kết đã duyệt có thể ngừng sử dụng khi cần.'}
          </p>
          {pending ? <>
            <Button variant="secondary" className="min-h-11 rounded-md! border border-outline-variant bg-white! sm:w-[174px]"
              disabled={change.isPending} loading={loading('reject')} onClick={decide('reject')}>Từ chối</Button>
            <Button className="min-h-11 sm:w-[218px]" disabled={change.isPending || inactive || (create ? units.isPending : products.isPending)}
              loading={loading('approve')} onClick={decide('approve')}>Duyệt liên kết</Button>
          </> : <Button variant="danger" className="min-h-11 sm:w-[218px]" loading={loading('disable')}
            onClick={decide('disable')}>Ngừng liên kết</Button>}
        </div>
      </div>}
    </section>
  </>;
}
