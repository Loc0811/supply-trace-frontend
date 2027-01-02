import { parseApiError } from '@core/api/problem';
import { getSessionVersion } from '@core/api/tokens';
import { useAuthStore } from '@core/auth/auth.store';
import { useUiStore } from '@core/ui/ui.store';
import { Button, ConfirmModal, Input, Select, Table, type TableColumn } from '@shared/components';
import { IconButton } from '@shared/components/IconButton';
import { formatQuantity } from '@shared/utils/format';
import { ClipboardCheck, Trash2 } from 'lucide-react';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { useTripDeliveryOptions } from '../api/planning.api';
import { tripError, useTripCommand, useTripError } from '../api/trips.api';
import type { TripCargo, TripScope, TripView } from '../types';
import { TripDialog } from './TripForm';

type DialogProps = { scope: TripScope; trip: TripView; onClose: () => void };

function manifestError(error: unknown, session: number | undefined) {
  if (session !== getSessionVersion()) return;
  useUiStore.getState().toastError(parseApiError(error).status === 422
    ? 'Kiểm tra kho giao, không gian, lô sẵn sàng cùng nhà cung cấp và trách nhiệm vận chuyển.' : tripError(error));
}

export function AddStopDialog({ scope, trip, onClose }: DialogProps) {
  const planning = useTripDeliveryOptions(scope, trip.id, true), mutation = useTripCommand(scope);
  useTripError(planning.error);
  const { register, watch, setValue, handleSubmit, setError, formState: { errors } } = useForm({ defaultValues: { workspace: '', destination: '' } });
  const workspace = watch('workspace'), destination = planning.data?.find((o) => o.workspaceId === workspace);
  const busy = mutation.isPending;
  return <TripDialog title="Thêm điểm giao" busy={busy} onClose={onClose}>
    <form noValidate onSubmit={handleSubmit((v) => {
      if (busy || !planning.isSuccess || scope.kind !== 'ops' || trip.organizerCompanyId !== scope.companyId || trip.status !== 'DRAFT') return;
      mutation.mutate({ id: trip.id, suffix: 'stops', payload: { workspaceId: v.workspace, destinationLocationId: v.destination }, successMessage: 'Đã thêm điểm giao.' }, {
        onSuccess: (_, __, session) => { if (session === getSessionVersion()) onClose(); },
        onError: (e, _, session) => {
          if (session !== getSessionVersion()) return;
          const problem = parseApiError(e);
          if (problem.status === 400) setError(problem.fieldErrors.workspaceId ? 'workspace' : 'destination',
            { message: 'Kiểm tra lại thông tin điểm giao.' }, { shouldFocus: true });
          else manifestError(e, session);
        },
      });
    })}>
      <div className="space-y-4 p-5">
        <fieldset disabled={busy || !planning.isSuccess} className="grid gap-4 sm:grid-cols-2">
          <Select label="Không gian nhận" required placeholder="Chọn không gian" value={workspace ?? ''} options={(planning.data ?? []).map((o) => ({ value: o.workspaceId, label: o.workspaceName + ' • ' + o.ownerCompanyName }))}
            {...register('workspace', { validate: (v) => planning.data?.some((o) => o.workspaceId === v) || 'Chọn không gian nhận hợp lệ.', onChange: () => setValue('destination', '') })} error={errors.workspace?.message} />
          <Select label="Kho giao" required placeholder="Chọn kho" value={watch('destination') ?? ''} options={(destination?.locations ?? []).map((l) => ({ value: l.id, label: l.name + ' • ' + l.address }))}
            {...register('destination', { validate: (v) => destination?.locations.some((l) => l.id === v) || 'Chọn kho giao hợp lệ trong không gian này.' })} error={errors.destination?.message} />
        </fieldset>
        {planning.isPending && <p role="status" className="text-sm text-on-surface-variant">Đang tải không gian và kho giao...</p>}
        {planning.isSuccess && !planning.data.length && <p role="status" className="text-sm text-on-surface-variant">Chưa có không gian nhận phù hợp cho chuyến này.</p>}
        {planning.isError && <p className="text-sm text-on-surface-variant">Chưa tải được dữ liệu điểm giao.</p>}
        {planning.isError && parseApiError(planning.error).status !== 403 && <Button variant="secondary" onClick={() => void planning.refetch()}>Tải lại dữ liệu</Button>}
      </div>
      <footer className="flex flex-wrap justify-between gap-3 border-t border-outline-variant p-5">
        <Button variant="secondary" disabled={busy} onClick={onClose}>Đóng</Button><Button type="submit" disabled={!planning.isSuccess} loading={busy}>Thêm điểm giao</Button>
      </footer>
    </form>
  </TripDialog>;
}

export function StopCargoDialog({ scope, trip, stopId, onClose }: DialogProps & { stopId: string }) {
  const stop = trip.stops.find((s) => s.id === stopId), cargo = trip.cargo.filter((c) => c.stopId === stopId);
  const canEdit = !!stop && scope.kind === 'ops' && trip.organizerCompanyId === scope.companyId && trip.status === 'DRAFT';
  const canConfirm = useAuthStore((s) => scope.kind === 'workspace' && s.hasWorkspacePermission(scope.workspaceId, 'WORKSPACE:receipt.confirm'));
  const planning = useTripDeliveryOptions(scope, trip.id, canEdit), mutation = useTripCommand(scope);
  useTripError(canEdit ? planning.error : null);
  const [removingId, setRemovingId] = useState<string | null>(null);
  const { register, watch, handleSubmit, reset, setError, formState: { errors } } = useForm({ defaultValues: { batch: '', weight: '' } });
  const ready = planning.data?.find((o) => o.workspaceId === stop?.workspaceId)?.readyBatches ?? [];
  const busy = mutation.isPending;
  const columns: TableColumn<TripCargo>[] = [
    { key: 'batch', title: 'Mã lô', className: 'min-w-32', render: (c) => <span className="wrap-anywhere">{c.batchCode ?? c.batchId}</span> },
    { key: 'weight', title: 'Khối lượng vận chuyển (kg)', className: 'min-w-40', render: (c) => formatQuantity(c.transportWeightKg) },
    { key: 'status', title: 'Trạng thái', className: 'min-w-28', render: (c) => ({ ALLOCATED: 'Đã xếp lô', RELEASED: 'Đã gỡ', LOADED: 'Đã lên xe', DELIVERED: 'Đã giao' }[c.status] ?? c.status) },
    ...(canEdit ? [{ key: 'actions', title: 'Thao tác', className: "", render: (c: TripCargo) => <IconButton label={"Gỡ lô"} variant={'danger'} disabled={busy} onClick={() => setRemovingId(c.id)}><Trash2 aria-hidden="true" /></IconButton> }]
      : scope.kind === 'workspace' && canConfirm ? [{
          key: 'actions',
          title: 'Thao tác',
          className: '',
          render: (c: TripCargo) => c.status === 'LOADED'
            ? <IconButton label="Lập phiếu nhận hàng" variant="neutral" to={`/workspaces/${scope.workspaceId}/batches?receive=${c.batchId}`}><ClipboardCheck aria-hidden="true" /></IconButton>
            : null,
        }] : []),
  ];
  return <TripDialog title={'Lô hàng • ' + (stop?.destinationSnapshot.name ?? 'Điểm giao')} busy={busy} onClose={onClose}>
    <div className="space-y-5 p-5">
      {stop ? <>
        {stop.destinationSnapshot.address && <p className="text-sm text-on-surface-variant wrap-anywhere">{stop.destinationSnapshot.address}</p>}
        <Table caption="Lô hàng tại điểm giao" columns={columns} dataSource={cargo} rowKey={(c) => c.id} emptyText="Chưa có lô tại điểm giao này." />
      </> : <p role="status" className="text-sm text-on-surface-variant">Điểm giao không còn trong chuyến này.</p>}
      {canEdit && <form noValidate className="space-y-4 border-t border-outline-variant pt-5" onSubmit={handleSubmit((v) => {
        if (busy || !planning.isSuccess || !canEdit) return;
        mutation.mutate({ id: trip.id, suffix: 'batches', payload: { stopId, batchId: v.batch, transportWeightKg: v.weight.trim().replace(',', '.') }, successMessage: 'Đã thêm lô vào điểm giao.' }, {
          onSuccess: (_, __, session) => { if (session === getSessionVersion()) reset(); },
          onError: (e, _, session) => {
            if (session !== getSessionVersion()) return;
            const problem = parseApiError(e);
            if (problem.status === 400 && !problem.fieldErrors.stopId) setError(problem.fieldErrors.batchId ? 'batch' : 'weight',
              { message: 'Kiểm tra lại thông tin lô và khối lượng.' }, { shouldFocus: true });
            else manifestError(e, session);
          },
        });
      })}>
        <h3 className="text-lg font-semibold">Thêm lô sẵn sàng</h3>
        <fieldset disabled={busy || !planning.isSuccess} className="grid gap-4 sm:grid-cols-2">
          <Select label="Lô hàng" required placeholder="Chọn lô sẵn sàng" value={watch('batch') ?? ''} options={ready.map((b) => ({ value: b.id, label: b.code + ' • ' + b.productCode + ' • ' + b.productName + ' • ' + formatQuantity(b.preparedQuantity, b.unitCode) }))}
            {...register('batch', { validate: (v) => ready.some((b) => b.id === v) || 'Chọn lô sẵn sàng cùng nhà cung cấp và trách nhiệm vận chuyển.' })} error={errors.batch?.message} />
          <Input label="Khối lượng vận chuyển (kg)" required inputMode="decimal" {...register('weight', { validate: (v) =>
            /^\d{1,15}([.,]\d{1,3})?$/.test(v.trim()) && Number(v.replace(',', '.')) >= 0.001 || 'Nhập khối lượng từ 0,001 kg, tối đa 3 chữ số thập phân.' })} error={errors.weight?.message} />
        </fieldset>
        {planning.isPending && <p role="status" className="text-sm text-on-surface-variant">Đang tải lô sẵn sàng...</p>}
        {planning.isSuccess && !ready.length && <p role="status" className="text-sm text-on-surface-variant">Điểm giao này chưa có lô Sẵn sàng phù hợp — kiểm tra lô đã chốt Sẵn sàng, đúng nhà cung cấp và đúng bên chịu trách nhiệm vận chuyển.</p>}
        {planning.isError && <p className="text-sm text-on-surface-variant">Chưa tải được danh sách lô phù hợp.</p>}
        {planning.isError && parseApiError(planning.error).status !== 403 && <Button variant="secondary" onClick={() => void planning.refetch()}>Tải lại dữ liệu</Button>}
        <Button type="submit" disabled={!planning.isSuccess || !ready.length} loading={busy}>Thêm lô</Button>
      </form>}
    </div>
    <footer className="border-t border-outline-variant p-5"><Button variant="secondary" disabled={busy} onClick={onClose}>Đóng</Button></footer>
    <ConfirmModal isOpen={!!removingId && canEdit} title="Gỡ lô khỏi chuyến?" description="Lô sẽ được trả về trạng thái sẵn sàng để tổ chức lại chuyến." confirmLabel="Gỡ lô"
      isPending={busy} onClose={() => setRemovingId(null)} onConfirm={() => {
        if (!removingId || busy || !canEdit || !cargo.some((c) => c.id === removingId)) return;
        mutation.mutate({ id: trip.id, suffix: 'batches/' + encodeURIComponent(removingId), method: 'DELETE', successMessage: 'Đã gỡ lô khỏi chuyến.' }, {
          onSettled: (_, e, __, session) => { if (session !== getSessionVersion()) return; setRemovingId(null); if (e) manifestError(e, session); },
        });
      }} />
  </TripDialog>;
}

