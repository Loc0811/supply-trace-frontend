import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { getSessionVersion } from '@core/api/tokens';
import { parseApiError } from '@core/api/problem';
import { useUiStore } from '@core/ui/ui.store';
import { Button, ConfirmModal, Input, LoadingSpinner } from '@shared/components';
import { formatCurrencyVnd, formatDateTime } from '@shared/utils/format';
import { useTransportBids, useTransportSelectionMutation } from '../api/selection.api';
import { useTripError, tripError } from '../api/trips.api';
import type { TransportMarketTrip, TripScope } from '../types';
import { TripDialog } from './TripForm';
import { MarketRoutePreview } from './MarketRoutePreview';

export function TransportBidForm({ scope, trip, onClose }: { scope: TripScope; trip: TransportMarketTrip; onClose: () => void }) {
  const tripId = trip.tripId, deadline = trip.bidDeadline;
  const bids = useTransportBids(scope, tripId), mutation = useTransportSelectionMutation(scope), [withdraw, setWithdraw] = useState(false);
  useTripError(bids.error);
  const bid = bids.data?.find((b) => b.transporterCompanyId === scope.companyId);
  const price = bid?.revisions.find((r) => r.current)?.tripPrice;
  const form = useForm({ values: { price: price == null ? '' : String(price) } });
  const open = Date.parse(deadline) > Date.now();
  return <TripDialog title={(bid?.status === 'WITHDRAWN' ? 'Nộp lại báo giá vận tải' : 'Báo giá vận tải') + ' • ' + (trip.tripCode ?? tripId)} busy={mutation.isPending} onClose={onClose}>
    <div className="space-y-5 p-5">
      <MarketRoutePreview route={trip} />
      <div className="space-y-5 border-t border-outline-variant pt-5"><h3 className="text-lg font-semibold">Chào giá / Lịch sử báo giá</h3>
      <p className="text-sm text-on-surface-variant">Hạn báo giá • {formatDateTime(deadline)}</p>
      {bids.isPending ? <LoadingSpinner label="Đang tải báo giá..." /> : bids.isError ? <p className="text-sm text-on-surface-variant">Chưa tải được báo giá của bạn.</p> : <>
        <form noValidate className="space-y-4" onSubmit={form.handleSubmit((v) => {
          if (mutation.isPending || !open) return;
          mutation.mutate({ id: tripId, suffix: 'bids', payload: { tripPrice: v.price.trim() }, successMessage: 'Đã gửi báo giá vận tải.' }, {
            onError: (e, _, session) => { if (session !== getSessionVersion()) return; const p = parseApiError(e);
              if (p.status === 400) form.setError('price', { message: 'Kiểm tra giá cước nguyên dương, tối đa 18 chữ số.' }, { shouldFocus: true });
              else useUiStore.getState().toastError(p.status === 422 ? 'Không thể chào giá cho chuyến này. Kiểm tra hạn thầu và gói Vận tải.' : tripError(e)); },
          });
        })}>
          <Input label="Giá trọn chuyến (đồng)" inputMode="numeric" required disabled={!open || mutation.isPending} {...form.register('price', { validate: (v) => /^\d{1,18}$/.test(v.trim()) && BigInt(v.trim()) > 0n || 'Nhập số tiền nguyên dương, tối đa 18 chữ số.' })} error={form.formState.errors.price?.message} />
          <div className="flex flex-wrap gap-3"><Button type="submit" disabled={!open} loading={mutation.isPending && mutation.variables?.suffix === 'bids'}>{bid?.status === 'WITHDRAWN' ? 'Nộp lại báo giá' : bid ? 'Cập nhật báo giá' : 'Gửi báo giá'}</Button>
            {bid?.status === 'SUBMITTED' && <Button variant="secondary" disabled={!open || mutation.isPending} onClick={() => setWithdraw(true)}>Rút báo giá</Button>}</div>
        </form>
        {!open && <p className="text-sm text-on-surface-variant">Đã hết hạn nhận báo giá.</p>}
        {!!bid?.revisions.length && <details><summary className="cursor-pointer text-sm font-semibold">{bid.revisions.length} lần báo giá</summary><ul className="mt-3 space-y-2 text-sm">{[...bid.revisions].sort((a, b) => b.revisionNumber - a.revisionNumber).map((r) => <li key={r.id}>Bản {r.revisionNumber} • {formatCurrencyVnd(r.tripPrice)} • {formatDateTime(r.submittedAt)} • {r.current ? 'Hiện tại' : 'Đã thay thế'}</li>)}</ul></details>}
      </>}
      </div>
    </div>
    <footer className="border-t border-outline-variant p-5"><Button variant="secondary" disabled={mutation.isPending} onClick={onClose}>Đóng</Button></footer>
    <ConfirmModal isOpen={withdraw} title="Rút báo giá?" description="Bạn có thể nộp lại khi chuyến vẫn đang nhận báo giá." confirmLabel="Rút báo giá" isPending={mutation.isPending} onClose={() => setWithdraw(false)} onConfirm={() => {
      if (mutation.isPending) return;
      mutation.mutate({ id: tripId, suffix: 'bids/withdraw', successMessage: 'Đã rút báo giá.' }, { onSettled: (_, e, __, session) => {
        if (session !== getSessionVersion()) return; setWithdraw(false); if (e) useUiStore.getState().toastError(tripError(e));
      } });
    }} />
  </TripDialog>;
}
