import { lazy, Suspense, useEffect, useMemo, useRef, useState } from 'react';
import { MapPin } from 'lucide-react';
import { useForm } from 'react-hook-form';
import { parseApiError } from '@core/api/problem';
import { getSessionVersion } from '@core/api/tokens';
import { useUiStore } from '@core/ui/ui.store';
import { useWorkspaceList } from '@features/workspaces';
import { Button, Input, LoadingSpinner, Select } from '@shared/components';
import { AddressInput } from './AddressInput';
import { useSaveLocation } from '../api/locations.api';
import { useCurrentLocation } from '../api/useCurrentLocation';
import type { LocationView } from '../types';

const LocationMap = lazy(() => import('./LocationMap'));

interface FormValues {
  name: string;
  address: string;
  workspaceId: string;
  status: LocationView['status'];
  latitude: string;
  longitude: string;
}

interface Props {
  companyId: string;
  location?: LocationView;
  readOnly?: boolean;
  onSaved: (location: LocationView) => void;
  onClose?: () => void;
  onSaving?: (saving: boolean) => void;
}

function defaults(location?: LocationView): FormValues {
  return {
    name: location?.name ?? '', address: location?.address ?? '',
    workspaceId: location?.workspaceId ?? '', status: location?.status ?? 'ACTIVE',
    latitude: location?.latitude?.toFixed(6) ?? '', longitude: location?.longitude?.toFixed(6) ?? '',
  };
}

function coordinate(value: string, limit: number) {
  const number = Number(value.trim().replace(',', '.'));
  return /^[-+]?\d{1,3}([.,]\d{1,6})?$/.test(value.trim()) && Math.abs(number) <= limit ? number : undefined;
}

export function LocationForm({ companyId, location, readOnly = false, onSaved, onClose, onSaving }: Props) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [showMap, setShowMap] = useState(!location);
  const workspaces = useWorkspaceList(companyId);
  const options = (workspaces.data ?? []).filter((item) => item.ownerCompanyId === companyId && item.status === 'ACTIVE')
    .map((item) => ({ value: item.id, label: item.name }));
  if (!location?.workspaceId) options.unshift({ value: '', label: 'Không gắn với không gian' });
  else if (!options.some((item) => item.value === location.workspaceId)) {
    options.unshift({ value: location.workspaceId, label: 'Giữ không gian hiện tại' });
  }
  const mutation = useSaveLocation(companyId);
  const { register, handleSubmit, watch, reset, setError, setValue, clearErrors, formState: { errors, isSubmitting, isDirty } } =
    useForm<FormValues>({ defaultValues: defaults(location) });
  const [lat, lng] = watch(['latitude', 'longitude']);
  const latitude = coordinate(lat, 90);
  const longitude = coordinate(lng, 180);
  // Keep Leaflet from moving a marker mid-drag when the previous address request finishes.
  const position = useMemo<[number, number] | undefined>(() =>
    latitude != null && longitude != null ? [latitude, longitude] : undefined, [latitude, longitude]);

  useEffect(() => {
    const element = dialog.current;
    if (!element) return;
    if (!element.open) element.showModal();
    return () => { if (element.open) element.close(); };
  }, []);
  useEffect(() => {
    if (workspaces.error) useUiStore.getState().toastError('Không tải được danh sách không gian nhận hàng.');
  }, [workspaces.error]);

  const setPoint = (lat?: number, lng?: number) => {
    if (isSubmitting) return;
    setValue('latitude', lat?.toFixed(6) ?? '', { shouldDirty: true });
    setValue('longitude', lng?.toFixed(6) ?? '', { shouldDirty: true });
    clearErrors(['latitude', 'longitude']);
  };
  const setAddress = (value: string) => setValue('address', value, { shouldDirty: true, shouldValidate: true });
  const device = useCurrentLocation(setPoint, setAddress);
  const selectPoint = (lat?: number, lng?: number) => {
    device.cancel();
    setPoint(lat, lng);
  };
  const submit = handleSubmit(async (values) => {
    if (device.progress) return;
    if ((lat.trim() || lng.trim()) && !position) {
      if (latitude == null) setError('latitude', { message: 'Nhập vĩ độ từ -90 đến 90, tối đa 6 số thập phân.' });
      if (longitude == null) setError('longitude', { message: 'Nhập kinh độ từ -180 đến 180, tối đa 6 số thập phân.' });
      return;
    }
    const version = getSessionVersion();
    const payload = {
      name: values.name.trim(), address: values.address.trim(),
      workspaceId: values.workspaceId && values.workspaceId !== location?.workspaceId ? values.workspaceId : undefined,
      latitude, longitude,
    };
    onSaving?.(true);
    try {
      const saved = await mutation.mutateAsync(location
        ? { id: location.id, payload: { ...payload, status: values.status, clearCoordinates: !position && location.latitude != null ? true : undefined } }
        : { payload });
      if (!saved || getSessionVersion() !== version) return;
      reset(defaults(saved));
      useUiStore.getState().toastSuccess(location ? 'Đã lưu địa điểm.' : 'Đã thêm địa điểm.');
      onSaved(saved);
    } catch (error) {
      if (getSessionVersion() !== version) return;
      const problem = parseApiError(error);
      const fieldErrors = problem.errors.filter(({ field }) => Object.hasOwn(values, field));
      if (problem.status === 400 && fieldErrors.length) {
        for (const { field } of fieldErrors) {
          setError(field as keyof FormValues, { message: 'Vui lòng kiểm tra lại giá trị này.' });
        }
        return;
      }
      const message = problem.status === 403 ? 'Bạn không có quyền quản lý địa điểm của công ty.'
        : problem.status === 404 ? 'Địa điểm hoặc không gian nhận hàng không còn khả dụng.'
        : problem.status === 429 ? 'Bạn gửi yêu cầu quá nhanh. Vui lòng thử lại sau.'
        : 'Không lưu được địa điểm. Vui lòng kiểm tra thông tin và thử lại.';
      useUiStore.getState().toastError(message);
    } finally { onSaving?.(false); }
  });

  const form = <form noValidate onSubmit={submit} aria-busy={isSubmitting}>
    <fieldset disabled={isSubmitting || readOnly} className={location ? 'min-w-0' : 'grid min-w-0 gap-6 p-4 sm:p-8 md:grid-cols-[minmax(0,344fr)_minmax(0,484fr)] md:gap-9'}>
      <div className="flex min-w-0 flex-col gap-5">
        <Input label="Tên địa điểm" required autoFocus={!location} placeholder="Nhập tên kho hoặc địa điểm" error={errors.name?.message}
          {...register('name', { validate: (v) => Boolean(v.trim()) || 'Vui lòng nhập tên địa điểm.', maxLength: { value: 150, message: 'Tên tối đa 150 ký tự.' } })} />
        <AddressInput error={errors.address?.message}
          field={register('address', { onChange: device.cancel, validate: (v) => Boolean(v.trim()) || 'Vui lòng nhập địa chỉ.', maxLength: { value: 2000, message: 'Địa chỉ tối đa 2.000 ký tự.' } })}
          onSelect={(item) => {
            selectPoint(item.latitude, item.longitude);
            setAddress(item.label);
            setShowMap(true);
          }} />
        <div className={location ? 'grid gap-4 xl:grid-cols-[minmax(0,1fr)_12rem]' : ''}>
          <Select label={location ? 'Không gian nhận hàng' : 'Kho nhận của không gian (nếu có)'} options={options}
            {...register('workspaceId')} placeholder="" disabled={workspaces.isPending || workspaces.isError}
            hint={!location ? 'Chỉ chọn nếu đây là kho nhận của không gian do công ty sở hữu.' : undefined} error={errors.workspaceId?.message} />
          {location && <Select label="Trạng thái" {...register('status')} placeholder="" error={errors.status?.message}
            options={[{ value: 'ACTIVE', label: 'Hoạt động' }, { value: 'INACTIVE', label: 'Ngừng hoạt động' }]} />}
        </div>
        {workspaces.isError && <Button variant="secondary" onClick={() => void workspaces.refetch()}>Tải lại không gian</Button>}
        <div className="grid gap-4 sm:grid-cols-2">
          <Input label="Vĩ độ" inputMode="decimal" {...register('latitude', { onChange: device.cancel })} error={errors.latitude?.message} />
          <Input label="Kinh độ" inputMode="decimal" {...register('longitude', { onChange: device.cancel })} error={errors.longitude?.message} />
        </div>
        {!readOnly && <div className={`flex flex-wrap items-center justify-between gap-2 text-sm text-link ${location ? 'rounded-md bg-primary-container px-4 py-1.5' : ''}`}>
          {location ? <button type="button" className="flex min-h-10 items-center gap-2 font-semibold hover:underline" aria-expanded={showMap} onClick={() => { device.cancel(); setShowMap(!showMap); }}>
            <MapPin size={16} aria-hidden="true" />{showMap ? 'Ẩn bản đồ' : 'Chọn trên bản đồ'}</button>
            : <span className="text-on-surface-variant">Có thể lưu địa chỉ trước và bổ sung vị trí sau.</span>}
          {(lat || lng) && <button type="button" className="min-h-10 font-semibold hover:underline" onClick={() => selectPoint()}>Xóa tọa độ</button>}
        </div>}
      </div>
      {!readOnly && showMap && <div inert={isSubmitting} className={location ? 'mt-5' : ''}><Suspense fallback={<LoadingSpinner label="Đang tải bản đồ..." />}>
        <LocationMap position={position} onChange={device.selectMapPoint} onLocate={device.locate} progress={device.progress} />
      </Suspense></div>}
    </fieldset>
    {readOnly && location && <div className="mt-5 flex flex-col gap-5">
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-md bg-primary-container px-4 py-1.5 text-sm text-link">
        <button type="button" className="flex min-h-10 items-center gap-2 font-semibold hover:underline" aria-expanded={showMap} onClick={() => { device.cancel(); setShowMap(!showMap); }}>
          <MapPin size={16} aria-hidden="true" />{showMap ? 'Ẩn bản đồ' : 'Xem trên bản đồ'}</button>
      </div>
      {showMap && <div inert><Suspense fallback={<LoadingSpinner label="Đang tải bản đồ..." />}>
        <LocationMap position={position} onChange={device.selectMapPoint} onLocate={device.locate} progress={device.progress} />
      </Suspense></div>}
    </div>}
    {!readOnly && <div className={location ? 'mt-6 flex justify-end' : 'flex flex-wrap justify-between gap-3 border-t border-outline-variant p-4 sm:px-8 sm:py-6'}>
      {!location && <Button variant="secondary" className="min-h-11 sm:w-32" disabled={isSubmitting} onClick={onClose}>Hủy</Button>}
      <Button type="submit" className={`min-h-11 ${location ? 'w-full sm:w-[260px]' : 'sm:w-56'}`} loading={isSubmitting} disabled={!!device.progress || (Boolean(location) && !isDirty)}>Lưu địa điểm</Button>
    </div>}
  </form>;

  if (location) return form;
  return <dialog ref={dialog} aria-labelledby="location-title" onCancel={(event) => { event.preventDefault(); if (!isSubmitting) onClose?.(); }}
    className="m-auto max-h-[calc(100dvh-32px)] w-[min(928px,calc(100vw-32px))] max-w-none overflow-auto rounded-lg border border-outline-variant bg-surface-container-low text-on-surface backdrop:bg-inverse-surface/40">
    <header className="border-b border-outline-variant p-4 sm:px-8 sm:py-6">
      <h2 id="location-title" className="text-2xl font-bold">Thêm địa điểm</h2>
      <p className="mt-3 text-[15px] text-on-surface-variant">Chọn một điểm trên bản đồ hoặc kéo ghim để tự động điền địa chỉ và tọa độ.</p>
    </header>
    {form}
  </dialog>;
}
