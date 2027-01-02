import { useEffect, useId, useRef, useState, type ReactNode } from 'react';
import { useForm, type UseFormReturn } from 'react-hook-form';
import { parseApiError } from '@core/api/problem';
import { getSessionVersion } from '@core/api/tokens';
import { uploadCompanyFile } from '@core/api/upload';
import { useAuthStore } from '@core/auth/auth.store';
import { useUiStore } from '@core/ui/ui.store';
import { Button, FormField, ImageUploadField, Input, Select, type SelectOption } from '@shared/components';
import { controlClassName } from '@shared/components/formStyles';
import { useSaveProduct, type ProductResource } from '../api/products.api';
import type { Product, ProductPayload } from '../types';
import { statusOptions, type ProductDialogProps } from './ProductCatalog';

export interface ProductValues {
  code: string;
  name: string;
  status: Product['status'];
  description: string;
  unitId: string;
  specifications: Record<string, string>;
}

export interface ProductFormProps<T extends Product> extends ProductDialogProps<T> {
  resource: ProductResource<T>;
  scopeName: string;
}

interface Props<T extends Product> extends ProductFormProps<T> {
  description: string;
  buildPayload: (values: ProductValues) => ProductPayload<T>;
  unitId?: string;
  units?: SelectOption[];
  specifications?: Record<string, string>;
  renderSpecifications?: (form: UseFormReturn<ProductValues>) => ReactNode;
  extraDetails?: ReactNode;
}

const trim = (value: string) => value.trim();

export function ProductFields({ form, units, descriptionLabel }: {
  form: UseFormReturn<ProductValues>;
  units?: SelectOption[];
  descriptionLabel: string;
}) {
  const descriptionId = useId();
  const { register, formState: { errors } } = form;
  return <>
    <div className="grid gap-5 @lg:grid-cols-[185px_1fr]">
      <Input label="Mã sản phẩm" placeholder="Nhập mã" required error={errors.code?.message}
        {...register('code', { setValueAs: trim, required: 'Vui lòng nhập mã sản phẩm.', maxLength: { value: 80, message: 'Mã tối đa 80 ký tự.' } })} />
      <Input label="Tên sản phẩm" placeholder="Nhập tên sản phẩm" required error={errors.name?.message}
        {...register('name', { setValueAs: trim, required: 'Vui lòng nhập tên sản phẩm.', maxLength: { value: 200, message: 'Tên tối đa 200 ký tự.' } })} />
    </div>
    {units && <Select label="Đơn vị tính" required placeholder="Chọn đơn vị" options={units} error={errors.unitId?.message}
      {...register('unitId', { required: 'Vui lòng chọn đơn vị tính.' })} />}
    <FormField id={descriptionId} label={descriptionLabel} error={errors.description?.message}>
      <textarea id={descriptionId} className={`${controlClassName} min-h-[118px]`} aria-invalid={!!errors.description}
        aria-describedby={errors.description && `${descriptionId}-error`} placeholder="Nhập thông tin sản phẩm (không bắt buộc)"
        {...register('description', { maxLength: units ? undefined : { value: 4000, message: 'Mô tả tối đa 4.000 ký tự.' } })} />
    </FormField>
  </>;
}

export function specificationTooLarge(value: unknown) {
  return new TextEncoder().encode(JSON.stringify(value)).length > 64000;
}

export function ProductDialog<T extends Product>({ product, resource, scopeName, readOnly, onClose, onSaved,
  description, unitId = '', units, specifications = {}, buildPayload, renderSpecifications, extraDetails }: Props<T>) {
  const dialog = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  const title = readOnly ? 'Chi tiết sản phẩm' : product ? 'Chỉnh sửa sản phẩm' : 'Thêm sản phẩm';
  const descriptionLabel = units ? 'Quy cách sản phẩm' : 'Mô tả';
  const companyId = useAuthStore((state) => state.actor?.company?.companyId ?? '');
  const [imageFileId, setImageFileId] = useState<string | null>(product?.imageFileId ?? null);
  const [imagePreviewUrl, setImagePreviewUrl] = useState<string | null>(product?.imageUrl ?? null);
  const [clearImage, setClearImage] = useState(false);
  const [uploadingImage, setUploadingImage] = useState(false);
  const save = useSaveProduct(resource);
  const form = useForm<ProductValues>({
    defaultValues: { code: product?.code ?? '', name: product?.name ?? '', status: product?.status ?? 'ACTIVE',
      description, unitId, specifications },
  });
  const { register, handleSubmit, setError, formState: { errors, isSubmitting } } = form;

  useEffect(() => {
    const element = dialog.current!;
    const previousFocus = document.activeElement;
    if (!element.open) element.showModal();
    return () => {
      if (element.open) element.close();
      if (previousFocus instanceof HTMLElement && previousFocus.isConnected) previousFocus.focus({ preventScroll: true });
    };
  }, []);

  const submit = handleSubmit(async (values) => {
    if (isSubmitting || uploadingImage || readOnly) return;
    const basePayload = buildPayload(values);
    if ('specification' in basePayload && specificationTooLarge(basePayload.specification)) {
      setError('description', { message: 'Tổng dung lượng quy cách và thông số không được vượt quá 64 KB.' }, { shouldFocus: true });
      return;
    }
    const imagePatch = product
      ? (clearImage && product.imageFileId
        ? { clearImage: true }
        : imageFileId && imageFileId !== product.imageFileId
          ? { imageFileId }
          : {})
      : (imageFileId ? { imageFileId } : {});
    const payload = { ...basePayload, ...imagePatch };
    const version = getSessionVersion();
    try {
      await save.mutateAsync({ id: product?.id, payload });
      if (version !== getSessionVersion()) return;
      useUiStore.getState().toastSuccess(product ? 'Đã cập nhật sản phẩm.' : 'Đã thêm sản phẩm.');
      onSaved();
    } catch (error) {
      if (version !== getSessionVersion()) return;
      const { status, fieldErrors, detail } = parseApiError(error);
      if (status === 400) {
        let matched = false;
        for (const key of ['code', 'name', 'description', 'unitId', 'specification', 'status'] as const) {
          if (!fieldErrors[key]) continue;
          setError(key === 'specification' ? 'description' : key, { message: 'Giá trị không hợp lệ. Vui lòng kiểm tra lại.' }, { shouldFocus: !matched });
          matched = true;
        }
        if (matched) return;
      }
      useUiStore.getState().toastError(
        status === 403 ? 'Bạn không có quyền quản lý sản phẩm.'
          : status === 404 ? 'Không tìm thấy sản phẩm hoặc dữ liệu liên quan.'
          : status === 409 ? 'Dữ liệu bị trùng hoặc đã thay đổi. Vui lòng kiểm tra lại mã sản phẩm.'
          : status === 422 && detail.includes('Unit cannot change') ? 'Không thể đổi đơn vị tính khi sản phẩm đã có trong đơn hàng.'
          : status === 422 ? 'Không thể lưu sản phẩm. Vui lòng kiểm tra lại thông tin.'
          : status === 429 ? 'Bạn gửi yêu cầu quá nhanh. Vui lòng thử lại sau.'
          : 'Không thể lưu sản phẩm. Vui lòng thử lại.',
      );
    }
  });

  const details = [
    ['Mã sản phẩm', product?.code], ['Tên sản phẩm', product?.name],
    [units ? 'Không gian' : 'Công ty', scopeName],
    ...(units ? [['Đơn vị', units.find((unit) => unit.value === unitId)?.label ?? 'Chưa có thông tin']] : []),
    ['Trạng thái', statusOptions.find((option) => option.value === product?.status)?.label],
  ];

  return <dialog ref={dialog} aria-labelledby={titleId} onCancel={(event) => { event.preventDefault(); if (!isSubmitting && !uploadingImage) onClose(); }}
    className="m-auto max-h-[calc(100dvh-2rem)] w-[min(684px,calc(100%-2rem))] max-w-none overflow-y-auto rounded-md border border-outline-variant bg-white text-on-surface backdrop:bg-on-surface/45">
    <form noValidate onSubmit={submit} className={`flex flex-col ${units ? 'sm:min-h-[min(788px,calc(100dvh-2.25rem))]' : 'sm:min-h-[min(676px,calc(100dvh-2.25rem))]'}`}>
      <header className="border-b border-outline-variant p-5 sm:px-8 sm:py-7">
        <h2 id={titleId} className="text-2xl font-bold">{title}</h2>
        <p className="mt-3 text-sm wrap-anywhere text-on-surface-variant">{scopeName} • {units ? 'Sản phẩm không gian' : 'Sản phẩm cung cấp'}</p>
      </header>
      {readOnly ? <div className="flex-1 p-5 sm:px-8">
        {product?.imageUrl && <div className="mb-5 overflow-hidden rounded-md border border-outline-variant bg-surface">
          <img src={product.imageUrl} alt={product.name} className="max-h-64 w-full object-contain" />
        </div>}
        <dl>{details.map(([label, value]) => <div key={label} className="flex justify-between gap-4 border-b border-outline-variant py-4 text-sm">
          <dt className="shrink-0 text-on-surface-variant">{label}</dt>
          <dd className="text-right font-semibold wrap-anywhere">{value}</dd>
        </div>)}</dl>
        <h3 className="mt-6 mb-3 font-bold">{descriptionLabel}</h3>
        <p className="rounded-md bg-surface-container-high p-4 text-sm wrap-anywhere whitespace-pre-wrap">{description || 'Chưa cập nhật'}</p>
        {extraDetails}
      </div> : <fieldset disabled={isSubmitting} className="@container flex min-w-0 flex-1 flex-col gap-6 p-5 sm:gap-8 sm:p-8">
        {companyId && <ImageUploadField
          label="Hình ảnh sản phẩm"
          hint="Tùy chọn. Hỗ trợ JPG, PNG, WEBP tối đa 5 MB."
          shape="square"
          value={imagePreviewUrl}
          disabled={isSubmitting}
          upload={(file) => uploadCompanyFile(companyId, file)}
          onBusyChange={setUploadingImage}
          onUploaded={(file, previewUrl) => {
            setImageFileId(file.id);
            setImagePreviewUrl(previewUrl);
            setClearImage(false);
          }}
          onRemove={() => {
            setImageFileId(null);
            setImagePreviewUrl(null);
            setClearImage(true);
          }}
        />}
        <ProductFields form={form} units={units} descriptionLabel={descriptionLabel} />
        {renderSpecifications?.(form)}
        {product ? <Select label="Trạng thái" placeholder="" options={statusOptions} error={errors.status?.message} {...register('status')} />
          : <p className="text-sm text-on-surface-variant">Sản phẩm mới được tạo ở trạng thái hoạt động.</p>}
      </fieldset>}
      <footer className="flex flex-wrap justify-between gap-3 border-t border-outline-variant p-5 sm:px-8 sm:py-7">
        <Button variant="secondary" className={`min-h-11 rounded-md! border border-outline-variant bg-white! enabled:hover:bg-surface! ${readOnly ? 'ml-auto sm:w-45' : 'sm:w-36'}`}
          disabled={isSubmitting || uploadingImage} onClick={onClose}>{readOnly ? 'Đóng' : 'Hủy'}</Button>
        {!readOnly && <Button type="submit" disabled={isSubmitting || uploadingImage} className="min-h-11 sm:w-59" loading={isSubmitting} loadingText="Đang lưu...">{product ? 'Lưu thay đổi' : 'Thêm sản phẩm'}</Button>}
      </footer>
    </form>
  </dialog>;
}
