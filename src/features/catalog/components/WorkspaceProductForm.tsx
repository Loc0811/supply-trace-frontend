import type { UseFormReturn } from 'react-hook-form';
import { Input } from '@shared/components';
import type { UnitView, WorkspaceProduct } from '../types';
import { ProductDialog, type ProductFormProps, type ProductValues } from './ProductDialog';

export const publicFields = [
  ['grade', 'Phân hạng'], ['variety', 'Giống'], ['origin', 'Xuất xứ'], ['packaging', 'Đóng gói'],
  ['netWeight', 'Khối lượng tịnh'], ['ingredients', 'Thành phần'],
  ['storageInstructions', 'Hướng dẫn bảo quản'], ['certificationStandard', 'Tiêu chuẩn chứng nhận'],
];

function text(value: unknown) {
  return typeof value === 'string' || typeof value === 'number' || typeof value === 'boolean' ? String(value) : '';
}

export function workspacePayload(
  { code, name, unitId, description, specifications: fields }: ProductValues,
  current: WorkspaceProduct['specification'] = {},
) {
  // Keep unedited values in their original JSON type, including fields outside the public schema.
  const specification = { ...current };
  for (const [key, value] of Object.entries({ ...fields, description })) {
    if (value === text(current[key])) continue;
    if (value.trim()) specification[key] = value.trim();
    else delete specification[key];
  }
  return { code, name, unitId, specification };
}

export function WorkspaceSpecifications({ form }: { form: UseFormReturn<ProductValues> }) {
  const { register, formState: { errors } } = form;
  return <details className="text-sm" open={errors.specifications ? true : undefined}>
    <summary className="cursor-pointer font-semibold text-link">Thông số công khai trên trang truy xuất QR</summary>
    <div className="mt-5 grid gap-5 @lg:grid-cols-2">
      {publicFields.map(([key, label]) => <Input key={key} label={label}
        error={errors.specifications?.[key]?.message}
        {...register(`specifications.${key}`, { maxLength: { value: 2000, message: 'Thông số tối đa 2.000 ký tự.' } })} />)}
    </div>
  </details>;
}

interface Props extends ProductFormProps<WorkspaceProduct> {
  units: UnitView[];
}

export function WorkspaceProductForm({ units, ...props }: Props) {
  const { product } = props;
  const current = product?.specification ?? {};
  const specifications = Object.fromEntries(publicFields.map(([key]) => [key, text(current[key])]));
  const visible = publicFields.filter(([key]) => specifications[key]);
  const options = units.filter((unit) => unit.active || unit.id === product?.unitId).map((unit) => ({
    value: unit.id, label: `${unit.name} (${unit.code})${unit.active ? '' : ' • Ngừng hoạt động'}`, disabled: !unit.active,
  }));
  if (product && !options.some((option) => option.value === product.unitId)) {
    options.push({ value: product.unitId, label: 'Đơn vị hiện tại (không có trong danh mục)', disabled: true });
  }

  return <ProductDialog {...props} description={text(current.description)} unitId={product?.unitId} units={options}
    specifications={specifications}
    buildPayload={(values) => ({ ...workspacePayload(values, current), ...(product && { status: values.status }) })}
    renderSpecifications={(form) => <WorkspaceSpecifications form={form} />}
    extraDetails={visible.length > 0 && <dl className="mt-5 grid gap-4 text-sm sm:grid-cols-2">
      {visible.map(([key, label]) => <div key={key}>
        <dt className="text-on-surface-variant">{label}</dt>
        <dd className="mt-1 font-semibold wrap-anywhere">{specifications[key]}</dd>
      </div>)}
    </dl>} />;
}
