import { useRef, useState } from 'react';
import { useForm } from 'react-hook-form';
import { getSessionVersion } from '@core/api/tokens';
import { createIdempotencyKey } from '@core/api/idempotency';
import { parseApiError } from '@core/api/problem';
import { useUiStore } from '@core/ui/ui.store';
import { Button, ConfirmModal, Input, Table, type TableColumn } from '@shared/components';
import { formatCurrencyVnd, formatDateTime } from '@shared/utils/format';
import { useTransportInvitations, useTransportSelectionMutation } from '../api/selection.api';
import { tripError, useTripError } from '../api/trips.api';
import { invitationStatuses, type TransportInvitation, type TripScope, type TripView } from '../types';
import { TripDialog, isUuid } from './TripForm';

export function TransportInvitationActions({ scope, invitation: i, organizer = false }: { scope: TripScope; invitation: TransportInvitation; organizer?: boolean }) {
  const mutation = useTransportSelectionMutation(scope), [action, setAction] = useState('');
  const attempt = useRef<string | null>(null);
  const available = i.status === 'PENDING' && Date.parse(i.expiresAt) > Date.now();
  if (scope.kind !== 'ops' || !available || !organizer && i.transporterCompanyId !== scope.companyId) return null;
  return <div className="flex flex-wrap gap-2">
    {organizer ? <Button variant="secondary" disabled={mutation.isPending} onClick={() => setAction('cancel')}>Hủy lời mời</Button> : <>
      <Button disabled={mutation.isPending} onClick={() => setAction('accept')}>Chấp nhận</Button>
      <Button variant="secondary" disabled={mutation.isPending} onClick={() => setAction('reject')}>Từ chối</Button>
    </>}
    <ConfirmModal isOpen={!!action} title={action === 'accept' ? 'Chấp nhận vận chuyển?' : action === 'cancel' ? 'Hủy lời mời?' : 'Từ chối lời mời?'}
      description={action === 'accept' ? 'Công ty của bạn nhận vận chuyển chuyến với giá ' + formatCurrencyVnd(i.offeredPrice) + '.' : 'Xác nhận phản hồi lời mời vận chuyển này.'}
      confirmLabel="Xác nhận" variant={action === 'accept' ? 'primary' : 'danger'} isPending={mutation.isPending} onClose={() => setAction('')} onConfirm={() => {
        if (!action || mutation.isPending) return;
        if (Date.parse(i.expiresAt) <= Date.now()) { setAction(''); useUiStore.getState().toastError('Lời mời đã hết hạn. Vui lòng tải lại danh sách.'); return; }
        if (action === 'accept' && !attempt.current) attempt.current = createIdempotencyKey('transport-accept');
        mutation.mutate({ id: i.tripId, suffix: `invitations/${i.id}/${action}`, ...(action === 'accept' ? { attemptKey: attempt.current! } : {}), successMessage: 'Đã cập nhật lời mời vận chuyển.' }, {
          onSettled: (_, e, __, session) => { if (session !== getSessionVersion()) return; setAction(''); if (e) useUiStore.getState().toastError(parseApiError(e).status === 422 ? 'Lời mời đã hết hạn hoặc công ty chưa đủ điều kiện vận chuyển.' : tripError(e)); else attempt.current = null; },
        });
      }} />
  </div>;
}

export function TransportInvitationPanel({ scope, trip, selected = false }: { scope: TripScope; trip: TripView; selected?: boolean }) {
  const organizer = trip.organizerCompanyId === scope.companyId;
  const show = scope.kind === 'ops' && (trip.status === 'MANIFEST_LOCKED' ? organizer && selected
    : trip.status === 'OPEN_DIRECT' || trip.selectionMethod === 'DIRECT' && ['CARRIER_ASSIGNED', 'IN_TRANSIT', 'COMPLETED'].includes(trip.status));
  const query = useTransportInvitations(scope, trip.id, show), [open, setOpen] = useState(false);
  useTripError(query.error);
  if (scope.kind !== 'ops' || !show) return null;
  const canInvite = organizer && ['MANIFEST_LOCKED', 'OPEN_DIRECT', 'BIDDING_CLOSED'].includes(trip.status) && query.isSuccess && !query.data.some((i) => i.status === 'PENDING' && Date.parse(i.expiresAt) > Date.now());
  const columns: TableColumn<TransportInvitation>[] = [
    { key: 'company', title: 'Nhà xe', render: (i) => <span className="wrap-anywhere">{i.transporterCompanyName ?? i.transporterCompanyId}</span> },
    { key: 'price', title: 'Giá trọn chuyến', render: (i) => formatCurrencyVnd(i.offeredPrice) },
    { key: 'expiry', title: 'Hạn phản hồi', render: (i) => formatDateTime(i.expiresAt) },
    { key: 'state', title: 'Trạng thái', render: (i) => invitationStatuses[i.status === 'PENDING' && Date.parse(i.expiresAt) <= Date.now() ? 'EXPIRED' : i.status] ?? i.status },
    { key: 'actions', title: 'Thao tác', render: (i) => <TransportInvitationActions scope={scope} invitation={i} organizer={organizer} /> },
  ];
  return <section className="mt-6 overflow-hidden rounded-md border border-outline-variant bg-white">
    <header className="flex flex-wrap items-center justify-between gap-3 p-5"><h2 className="text-lg font-semibold">Lời mời vận chuyển</h2>{canInvite && <Button onClick={() => setOpen(true)}>Mời nhà xe</Button>}</header>
    <Table caption="Lời mời vận chuyển" columns={columns} dataSource={query.data ?? []} rowKey={(i) => i.id} loading={query.isPending}
      error={query.isError ? 'Chưa tải được lời mời.' : undefined} onRetry={parseApiError(query.error).status === 403 ? undefined : () => void query.refetch()} emptyText="Chưa có lời mời." />
    {open && <InvitationForm scope={scope} trip={trip} onClose={() => setOpen(false)} />}
  </section>;
}

function InvitationForm({ scope, trip, onClose }: { scope: TripScope; trip: TripView; onClose: () => void }) {
  const mutation = useTransportSelectionMutation(scope), attempt = useRef<{ body: string; key: string } | null>(null);
  const { register, handleSubmit, setError, formState: { errors } } = useForm({ defaultValues: { company: '', price: '', expiry: '' } });
  return <TripDialog title="Mời nhà xe trực tiếp" busy={mutation.isPending} onClose={onClose}>
    <form noValidate onSubmit={handleSubmit((v) => {
      if (mutation.isPending) return;
      const payload = { transporterCompanyId: v.company.trim(), offeredPrice: v.price.trim(), expiresAt: new Date(v.expiry + '+07:00').toISOString() }, body = JSON.stringify(payload);
      if (attempt.current?.body !== body) attempt.current = { body, key: createIdempotencyKey('transport-invite') };
      mutation.mutate({ id: trip.id, suffix: 'invitations', payload, attemptKey: attempt.current.key, successMessage: 'Đã gửi lời mời vận chuyển.' }, {
        onSuccess: (_, __, session) => { if (session === getSessionVersion()) onClose(); },
        onError: (e, _, session) => {
          if (session !== getSessionVersion()) return;
          const p = parseApiError(e);
          if (p.status === 400) setError(p.fieldErrors.transporterCompanyId ? 'company' : p.fieldErrors.expiresAt ? 'expiry' : 'price', { message: 'Kiểm tra lại thông tin lời mời.' }, { shouldFocus: true });
          else useUiStore.getState().toastError(p.status === 422 ? 'Kiểm tra gói Vận tải của nhà xe và hạn phản hồi trong tương lai.' : tripError(e));
        },
      });
    })}>
      <fieldset disabled={mutation.isPending} className="space-y-5 p-5">
        <Input label="Mã công ty nhà xe" required {...register('company', { validate: (v) => isUuid(v) && v.trim().toLowerCase() !== scope.companyId.toLowerCase() || 'Nhập UUID nhà xe khác công ty tổ chức.' })} error={errors.company?.message} />
        <Input label="Giá trọn chuyến (đồng)" required inputMode="numeric" {...register('price', { validate: (v) => /^\d{1,18}$/.test(v.trim()) && BigInt(v.trim()) > 0n || 'Nhập số tiền nguyên dương, tối đa 18 chữ số.' })} error={errors.price?.message} />
        <Input label="Hạn phản hồi" required type="datetime-local" hint="Giờ Việt Nam (GMT+7)" {...register('expiry', { validate: (v) => !!v && Date.parse(v + '+07:00') > Date.now() || 'Chọn hạn phản hồi trong tương lai.' })} error={errors.expiry?.message} />
      </fieldset>
      <footer className="flex flex-wrap justify-between gap-3 border-t border-outline-variant p-5"><Button variant="secondary" disabled={mutation.isPending} onClick={onClose}>Hủy</Button><Button type="submit" loading={mutation.isPending}>Gửi lời mời</Button></footer>
    </form>
  </TripDialog>;
}
