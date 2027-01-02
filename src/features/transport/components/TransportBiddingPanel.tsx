import { createIdempotencyKey } from '@core/api/idempotency';
import { parseApiError } from '@core/api/problem';
import { getSessionVersion } from '@core/api/tokens';
import { useUiStore } from '@core/ui/ui.store';
import { Button, ConfirmModal, DateTimePicker, Table, type TableColumn } from '@shared/components';
import { IconButton } from '@shared/components/IconButton';
import { formatCurrencyVnd, formatDateTime } from '@shared/utils/format';
import { useIsMutating } from '@tanstack/react-query';
import { Gavel } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { Controller, useForm } from 'react-hook-form';
import { useTransportBids, useTransportSelectionMutation } from '../api/selection.api';
import { tripError, useTripError } from '../api/trips.api';
import type { TransportBid, TransportBidRevision, TripScope, TripView } from '../types';

const bidStatuses: Record<string, string> = { SUBMITTED: 'Đã nộp', WITHDRAWN: 'Đã rút', SELECTED: 'Đã chọn', NOT_SELECTED: 'Không được chọn' };

export function TransportBiddingPanel({ scope, trip, selected = false }: { scope: TripScope; trip: TripView; selected?: boolean }) {
  const organizer = scope.kind === 'ops' && trip.organizerCompanyId === scope.companyId;
  const history = trip.selectionMethod === 'BIDDING' && ['CARRIER_ASSIGNED', 'IN_TRANSIT', 'COMPLETED', 'CANCELLED'].includes(trip.status);
  const show = organizer && (trip.status === 'MANIFEST_LOCKED' ? selected : ['OPEN_FOR_BIDDING', 'BIDDING_CLOSED'].includes(trip.status) || history);
  const bids = useTransportBids(scope, trip.id, show && trip.status !== 'MANIFEST_LOCKED'), mutation = useTransportSelectionMutation(scope);
  useTripError(show ? bids.error : null);
  const busy = useIsMutating({ mutationKey: ['company', scope.companyId, 'transport'] }) > 0;
  const [close, setClose] = useState(false), [choosingId, setChoosingId] = useState<string | null>(null), [now, setNow] = useState(Date.now);
  const attempt = useRef<{ bidId: string; key: string } | null>(null);
  const form = useForm({ defaultValues: { deadline: '' } }), rows = bids.data ?? [];
  const elapsed = trip.status === 'OPEN_FOR_BIDDING' && !!trip.bidDeadline && Date.parse(trip.bidDeadline) <= Date.now();
  const canAward = bids.isSuccess && (trip.status === 'BIDDING_CLOSED' || elapsed);
  const choosing = rows.find((b) => b.id === choosingId), revision = choosing?.revisions.find((r) => r.current);
  const canOpen = trip.status === 'MANIFEST_LOCKED' || trip.status === 'BIDDING_CLOSED' || elapsed;
  useEffect(() => {
    if (!show || trip.status !== 'OPEN_FOR_BIDDING' || !trip.bidDeadline) return;
    const remaining = Date.parse(trip.bidDeadline) - Date.now();
    if (!Number.isFinite(remaining) || remaining <= 0) return;
    const timer = setTimeout(() => { setNow(Date.now()); void bids.refetch(); }, Math.min(remaining + 1, 2_147_483_647));
    return () => clearTimeout(timer);
  }, [show, trip.status, trip.bidDeadline, now, bids.refetch]);
  useEffect(() => {
    if (!canAward || choosingId && (!choosing || choosing.status !== 'SUBMITTED' || !revision)) setChoosingId(null);
    if (trip.status !== 'OPEN_FOR_BIDDING' || elapsed) setClose(false);
  }, [canAward, choosingId, choosing?.status, revision?.id, trip.status, elapsed]);
  if (!show) return null;
  const report = (error: unknown, session: number | undefined, awarding = false) => {
    if (session !== getSessionVersion()) return;
    useUiStore.getState().toastError(parseApiError(error).status === 422
      ? awarding ? 'Nhà xe hoặc báo giá không còn đủ điều kiện. Vui lòng tải lại và chọn lại.' : 'Chọn hạn nhận báo giá trong tương lai.'
      : tripError(error));
  };
  const columns: TableColumn<TransportBid>[] = [
    { key: 'company', title: 'Nhà xe', className: 'min-w-40', render: (b) => <span className="wrap-anywhere">{b.transporterCompanyName ?? b.transporterCompanyId}</span> },
    { key: 'price', title: 'Giá trọn chuyến', className: 'whitespace-nowrap', render: (b) => formatCurrencyVnd(b.revisions.find((r) => r.current)?.tripPrice) },
    { key: 'date', title: 'Gửi lúc', className: 'whitespace-nowrap', render: (b) => formatDateTime(b.revisions.find((r) => r.current)?.submittedAt) },
    { key: 'status', title: 'Trạng thái', className: 'whitespace-nowrap', render: (b) => bidStatuses[b.status] ?? b.status },
    { key: 'history', title: 'Lịch sử', render: (b) => <TransportBidHistory revisions={b.revisions} /> },
    { key: 'actions', title: 'Thao tác', render: (b) => canAward && b.status === 'SUBMITTED' && b.revisions.some((r) => r.current)
      ? <IconButton label={"Chọn nhà xe"} variant={'neutral'} disabled={busy || bids.isFetching} onClick={() => setChoosingId(b.id)}><Gavel aria-hidden="true" /></IconButton> : null },
  ];
  return <section className="mt-6 overflow-hidden rounded-md border border-outline-variant bg-white">
    <header className="flex flex-wrap items-center justify-between gap-4 p-5"><div>
      <h2 className="text-lg font-semibold">Nhà xe tham gia đấu thầu</h2>
      <p className="mt-2 text-sm text-on-surface-variant">{rows.length} nhà xe đã nộp giá</p>
      {trip.bidDeadline && <p className="mt-2 text-sm text-on-surface-variant">Hạn nhận giá • {formatDateTime(trip.bidDeadline)}</p>}
    </div>
      {trip.status === 'OPEN_FOR_BIDDING' && !elapsed && <Button variant="secondary" disabled={busy} onClick={() => setClose(true)}>Đóng nhận báo giá</Button>}
    </header>
    {canOpen && <form noValidate className="flex flex-wrap items-end gap-4 px-5 pb-5" onSubmit={form.handleSubmit((v) => {
      if (busy) return;
      mutation.mutate({ id: trip.id, suffix: 'open-bidding', payload: { bidDeadline: new Date(v.deadline + '+07:00').toISOString() }, successMessage: 'Đã mở nhận báo giá vận tải.' }, {
        onError: (e, _, session) => { if (session !== getSessionVersion()) return; if (parseApiError(e).status === 400) form.setError('deadline', { message: 'Kiểm tra hạn báo giá.' }, { shouldFocus: true }); else report(e, session); },
      });
    })}>
      <Controller name={'deadline'} control={form.control} rules={{ validate: (v) => !!v && Date.parse(v + '+07:00') > Date.now() || 'Chọn hạn trong tương lai.' }} render={({ field }) => <DateTimePicker {...field} label="Hạn báo giá mới" required disabled={busy} hint="Giờ Việt Nam (GMT+7)" error={form.formState.errors.deadline?.message} />} />
      <Button type="submit" disabled={busy} loading={mutation.isPending && mutation.variables?.suffix === 'open-bidding'}>{elapsed ? 'Gia hạn nhận giá' : trip.status === 'BIDDING_CLOSED' ? 'Mở lại đấu thầu' : 'Mở đấu thầu'}</Button>
    </form>}
    <Table caption="Nhà xe tham gia đấu thầu" columns={columns} dataSource={rows} rowKey={(b) => b.id}
      loading={trip.status !== 'MANIFEST_LOCKED' && bids.isPending} error={bids.isError ? 'Chưa tải được danh sách báo giá.' : undefined}
      onRetry={parseApiError(bids.error).status === 403 ? undefined : () => void bids.refetch()} emptyText="Chưa có nhà xe nộp báo giá." />
    <ConfirmModal isOpen={close} title="Đóng nhận báo giá?" description="Nhà xe sẽ không thể nộp hoặc sửa giá. Bạn có thể chọn nhà xe từ các báo giá đã nộp."
      confirmLabel="Đóng nhận giá" variant="primary" isPending={mutation.isPending} onClose={() => setClose(false)} onConfirm={() => {
        if (busy || trip.status !== 'OPEN_FOR_BIDDING') return;
        mutation.mutate({ id: trip.id, suffix: 'close-bidding', successMessage: 'Đã đóng nhận báo giá.' }, {
          onSettled: (_, e, __, session) => { if (session !== getSessionVersion()) return; setClose(false); if (e) useUiStore.getState().toastError(tripError(e)); },
        });
      }} />
    <ConfirmModal isOpen={!!choosing && canAward} title="Chọn nhà xe vận chuyển?" variant="primary" confirmLabel="Chọn nhà xe"
      description={choosing ? 'Chọn ' + (choosing.transporterCompanyName ?? choosing.transporterCompanyId) + ' vận chuyển chuyến với giá ' + formatCurrencyVnd(revision?.tripPrice) + '?' : ''}
      isPending={mutation.isPending} onClose={() => setChoosingId(null)} onConfirm={() => {
        if (busy || !canAward || !choosing || choosing.status !== 'SUBMITTED' || !revision) return;
        if (attempt.current?.bidId !== choosing.id) attempt.current = { bidId: choosing.id, key: createIdempotencyKey('transport-award') };
        mutation.mutate({ id: trip.id, suffix: 'award', payload: { bidId: choosing.id }, attemptKey: attempt.current.key, successMessage: 'Đã chọn nhà xe vận chuyển.' }, {
          onSuccess: (_, __, session) => { if (session === getSessionVersion()) { setChoosingId(null); attempt.current = null; } },
          onError: (e, _, session) => report(e, session, true),
        });
      }} />
  </section>;
}

function TransportBidHistory({ revisions }: { revisions: readonly TransportBidRevision[] }) {
  const columns: TableColumn<TransportBidRevision>[] = [
    { key: 'revision', title: 'Phiên bản', render: (r) => String(r.revisionNumber).padStart(2, '0') },
    { key: 'price', title: 'Giá cước', render: (r) => formatCurrencyVnd(r.tripPrice) },
    { key: 'date', title: 'Thời điểm', render: (r) => formatDateTime(r.submittedAt) },
    { key: 'current', title: 'Hiệu lực', render: (r) => r.current ? 'Hiện tại' : 'Đã thay thế' },
  ];
  return <details><summary className="cursor-pointer whitespace-nowrap text-link">{revisions.length} lần báo giá</summary>
    <div className="mt-3 min-w-64"><Table caption="Lịch sử báo giá vận tải" columns={columns}
      dataSource={[...revisions].sort((a, b) => b.revisionNumber - a.revisionNumber)} rowKey={(r) => r.id} emptyText="Chưa có lịch sử báo giá." /></div>
  </details>;
}
