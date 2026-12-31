import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { getSessionVersion } from '@core/api/tokens';
import { parseApiError } from '@core/api/problem';
import { useUiStore } from '@core/ui/ui.store';
import { Button, Input, LoadingSpinner, Select } from '@shared/components';
import { formatQuantity } from '@shared/utils/format';
import { useTripAssignments, useDispatchMembers } from '../api/assignments.api';
import { useVehicles } from '../api/vehicles.api';
import { useTripCommand, tripError, useTripError } from '../api/trips.api';
import type { TripScope, TripView, TripAssignment } from '../types';
import { TripDialog, isUuid } from './TripForm';
import { AssignmentHistory } from './AssignmentHistory';

export function TripAssignmentPanel({ scope, trip }: { scope: TripScope; trip: TripView }) {
  const enabled = scope.kind === 'ops' && !!trip.carrierCompanyId;
  const query = useTripAssignments(scope, trip.id, enabled), [open, setOpen] = useState(false);
  useTripError(query.error);
  if (!enabled) return null;
  const current = query.data?.find((a) => !a.endedAt);
  return <section className="mt-6 overflow-hidden rounded-md border border-outline-variant bg-white">
    <header className="flex flex-wrap items-center justify-between gap-3 p-5"><h2 className="text-lg font-semibold">Phương tiện và tài xế</h2>
      {trip.carrierCompanyId === scope.companyId && ['CARRIER_ASSIGNED', 'IN_TRANSIT'].includes(trip.status) && <Button disabled={!query.isSuccess} onClick={() => setOpen(true)}>{current ? 'Đổi xe và tài xế' : 'Phân xe và tài xế'}</Button>}</header>
    {query.isPending ? <LoadingSpinner label="Đang tải phân công..." /> : query.isError ? <div className="space-y-3 p-5"><p className="text-sm text-on-surface-variant">{parseApiError(query.error).status === 403 ? 'Bạn không có quyền xem phân công.' : 'Chưa tải được lịch sử phân công.'}</p>
      {parseApiError(query.error).status !== 403 && <Button variant="secondary" onClick={() => void query.refetch()}>Thử lại phân công</Button>}</div> : <AssignmentHistory assignments={query.data} />}
    {open && <TripAssignmentForm scope={scope} trip={trip} current={current} onClose={() => setOpen(false)} />}
  </section>;
}

export function TripAssignmentForm({ scope, trip, current, onClose }: { scope: TripScope; trip: TripView; current?: TripAssignment; onClose: () => void }) {
  const vehicles = useVehicles(scope.companyId), members = useDispatchMembers(scope.companyId), mutation = useTripCommand(scope);
  useTripError(vehicles.error);
  const form = useForm({ defaultValues: { vehicle: current?.vehicleId ?? '', driver: current?.driverMembershipId ?? '' } });
  const chosen = vehicles.data?.find((v) => v.id === form.watch('vehicle')), weight = trip.cargo.reduce((n, c) => n + c.transportWeightKg, 0);
  return <TripDialog title={'Phân xe và tài xế • ' + trip.code} busy={mutation.isPending} onClose={onClose}>
    <form noValidate onSubmit={form.handleSubmit((v) => {
      if (mutation.isPending) return;
      mutation.mutate({ id: trip.id, suffix: 'assignments', payload: { vehicleId: v.vehicle, driverMembershipId: v.driver.trim() }, successMessage: 'Đã phân công phương tiện và tài xế.' }, {
        onSuccess: (_, __, session) => { if (session === getSessionVersion()) onClose(); },
        onError: (e, _, session) => { if (session !== getSessionVersion()) return; const p = parseApiError(e);
          if (p.status === 400) form.setError(p.fieldErrors.driverMembershipId ? 'driver' : 'vehicle', { message: 'Kiểm tra xe và thành viên tài xế.' }, { shouldFocus: true });
          else useUiStore.getState().toastError(p.status === 422 ? 'Xe phải đang hoạt động, đủ tải; tài xế thuộc công ty nhà xe và có quyền lái xe.' : p.status === 409 ? 'Xe hoặc tài xế đang chạy chuyến khác, hoặc trạng thái chuyến đã thay đổi.' : tripError(e)); },
      });
    })}>
      <fieldset disabled={mutation.isPending || !vehicles.isSuccess || members.isPending} className="space-y-5 p-5">
        <Select label="Phương tiện" required placeholder="Chọn xe đang hoạt động" options={(vehicles.data ?? []).filter((v) => v.status === 'ACTIVE').map((v) => ({ value: v.id, label: v.plateNumber + (v.capacityKg == null ? '' : ' • ' + formatQuantity(v.capacityKg, 'kg')) }))}
          {...form.register('vehicle', { validate: (id) => vehicles.data?.some((v) => v.id === id && v.status === 'ACTIVE') || 'Chọn phương tiện đang hoạt động.' })} error={form.formState.errors.vehicle?.message} />
        {members.isSuccess ? <Select label="Tài xế" required placeholder="Chọn nhân viên công ty" options={members.data.filter((m) => m.status === 'ACTIVE').map((m) => ({ value: m.id, label: m.full_name + ' • ' + m.email }))}
          {...form.register('driver', { validate: (id) => members.data.some((m) => m.id === id && m.status === 'ACTIVE') || 'Chọn nhân viên đang hoạt động.' })} error={form.formState.errors.driver?.message} /> :
          <Input label="Mã thành viên tài xế" required hint="Chưa tải được danh sách nhân viên. Nhập mã thành viên thuộc công ty nhà xe."
            {...form.register('driver', { validate: (id) => isUuid(id) || 'Nhập UUID thành viên hợp lệ.' })} error={form.formState.errors.driver?.message} />}
        <p className="rounded-md bg-primary-container p-4 text-sm">Tổng tải {formatQuantity(weight, 'kg')}{chosen?.capacityKg != null ? ' / Tải trọng xe ' + formatQuantity(chosen.capacityKg, 'kg') : ''}</p>
        <p className="text-sm text-on-surface-variant">Xe và tài xế được phân cho toàn bộ chuyến. Tài xế cần quyền lái xe của công ty, không cần gia nhập workspace. {current ? 'Phân công hiện tại sẽ kết thúc khi xác nhận.' : ''}</p>
      </fieldset>
      {(vehicles.isPending || members.isPending) && <LoadingSpinner label="Đang tải đội xe và nhân sự..." />}
      {vehicles.isError && <Button variant="secondary" className="m-5" onClick={() => void vehicles.refetch()}>Tải lại đội xe</Button>}
      {members.isError && parseApiError(members.error).status !== 403 && <Button variant="secondary" className="m-5" onClick={() => void members.refetch()}>Tải lại nhân sự</Button>}
      <footer className="flex flex-wrap justify-between gap-3 border-t border-outline-variant p-5"><Button variant="secondary" disabled={mutation.isPending} onClick={onClose}>Hủy</Button><Button type="submit" disabled={!vehicles.isSuccess || members.isPending} loading={mutation.isPending}>Xác nhận phân công</Button></footer>
    </form>
  </TripDialog>;
}
