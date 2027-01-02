import { createIdempotencyKey } from '@core/api/idempotency';
import { parseApiError } from '@core/api/problem';
import { getSessionVersion } from '@core/api/tokens';
import { useUiStore } from '@core/ui/ui.store';
import { Button, DateTimePicker, Input, Select } from '@shared/components';
import { formatCurrencyVnd, formatDateTime } from '@shared/utils/format';
import { useRef, useState } from 'react';
import { Controller, useForm } from 'react-hook-form';
import { useTransportAwards, useTransportSelectionMutation } from '../api/selection.api';
import { tripError, useTripError } from '../api/trips.api';
import type { TransportAward, TripScope, TripView } from '../types';
import { TripDialog } from './TripForm';

export function TransportAwardPanel({ scope, trip }: { scope: TripScope; trip: TripView }) {
  const organizer = trip.organizerCompanyId === scope.companyId;
  const enabled = scope.kind === 'ops' && organizer && trip.selectionMethod !== 'INTERNAL' && !['DRAFT', 'MANIFEST_LOCKED'].includes(trip.status);
  const awards = useTransportAwards(scope, trip.id, enabled), [revoke, setRevoke] = useState<TransportAward | null>(null);
  useTripError(enabled ? awards.error : null);
  if (!enabled || !awards.data?.length) return null;
  return <section className="mt-6 space-y-4 rounded-md border border-outline-variant bg-white p-5">
    <h2 className="text-lg font-semibold">Nhà xe và lịch sử lựa chọn</h2>
    <ul className="space-y-3">
      {[...awards.data].sort((a, b) => b.selectedAt.localeCompare(a.selectedAt)).map((a) => <li key={a.id} className="space-y-2 rounded-md border border-outline-variant p-4 text-sm">
        <p className="font-semibold wrap-anywhere">{a.transporterCompanyName ?? a.transporterCompanyId} • {formatCurrencyVnd(a.tripPrice)}</p>
        <p>{a.status === 'REVOKED' ? 'Đã thu hồi' : a.status === 'ACTIVE' ? 'Đang được chọn' : a.status} • {formatDateTime(a.selectedAt)}</p>
        {a.revokedAt && <p className="wrap-anywhere">Thu hồi lúc {formatDateTime(a.revokedAt)} • {a.revocationReason}</p>}
        {a.status === 'ACTIVE' && trip.status === 'CARRIER_ASSIGNED' && <Button variant="secondary" onClick={() => setRevoke(a)}>Thu hồi nhà xe</Button>}
      </li>)}
    </ul>
    {awards.isError && <p className="text-sm text-on-surface-variant">Chưa cập nhật được lịch sử nhà xe.</p>}
    {awards.isError && parseApiError(awards.error).status !== 403 && <Button variant="secondary" onClick={() => void awards.refetch()}>Thử lại lịch sử</Button>}
    {revoke && <RevokeTransportForm scope={scope} trip={trip} award={revoke} onClose={() => setRevoke(null)} />}
  </section>;
}

function RevokeTransportForm({ scope, trip, award, onClose }: { scope: TripScope; trip: TripView; award: TransportAward; onClose: () => void }) {
  const mutation = useTransportSelectionMutation(scope), attempt = useRef<{ body: string; key: string } | null>(null);
  const form = useForm({ defaultValues: { reason: '', mode: 'OPEN_DIRECT', deadline: '' } }), mode = form.watch('mode');
  return <TripDialog title="Thay đổi nhà xe vận chuyển" busy={mutation.isPending} onClose={onClose}>
    <form noValidate onSubmit={form.handleSubmit((v) => {
      if (mutation.isPending) return;
      const payload = { reason: v.reason.trim(), reopenMode: v.mode, ...(v.mode === 'OPEN_FOR_BIDDING' ? { newBidDeadline: new Date(v.deadline + '+07:00').toISOString() } : {}) }, body = JSON.stringify(payload);
      if (attempt.current?.body !== body) attempt.current = { body, key: createIdempotencyKey('transport-revoke') };
      mutation.mutate({ id: trip.id, suffix: `awards/${award.id}/revoke`, payload, attemptKey: attempt.current.key, successMessage: 'Đã thu hồi nhà xe và mở lại lựa chọn.' }, {
        onSuccess: (_, __, session) => { if (session === getSessionVersion()) onClose(); },
        onError: (e, _, session) => { if (session !== getSessionVersion()) return; const p = parseApiError(e);
          if (p.status === 400) form.setError(p.fieldErrors.newBidDeadline ? 'deadline' : p.fieldErrors.reopenMode ? 'mode' : 'reason', { message: 'Kiểm tra thông tin thu hồi.' }, { shouldFocus: true });
          else useUiStore.getState().toastError(p.status === 422 ? 'Mở lại thầu cần hạn mới trong tương lai. Chọn từ báo giá cũ cần có nhà xe khác chưa được chọn.' : tripError(e)); },
      });
    })}>
      <fieldset disabled={mutation.isPending} className="space-y-5 p-5"><p className="text-sm text-on-surface-variant">Phân công xe và tài xế hiện tại sẽ kết thúc. Lịch sử nhà xe được giữ lại.</p>
        <Input label="Lý do thu hồi" required maxLength={2000} {...form.register('reason', { validate: (v) => !!v.trim() && v.trim().length <= 2000 || 'Nhập lý do từ 1 đến 2000 ký tự.' })} error={form.formState.errors.reason?.message} />
        <Select label="Cách chọn lại nhà xe" placeholder="" options={[{ value: 'OPEN_DIRECT', label: 'Mời nhà xe trực tiếp' }, { value: 'OPEN_FOR_BIDDING', label: 'Mở lại đấu thầu' }, { value: 'BIDDING_CLOSED', label: 'Chọn từ báo giá cũ' }]} {...form.register('mode', { deps: ['deadline'] })} />
        {mode === 'OPEN_FOR_BIDDING' && <Controller name={'deadline'} control={form.control} rules={{ validate: (v, data) => data.mode !== 'OPEN_FOR_BIDDING' || !!v && Date.parse(v + '+07:00') > Date.now() || 'Chọn hạn trong tương lai.' }} render={({ field }) => <DateTimePicker {...field} label="Hạn báo giá mới" required hint="Giờ Việt Nam (GMT+7)" error={form.formState.errors.deadline?.message} />} />}
      </fieldset>
      <footer className="flex flex-wrap justify-between gap-3 border-t border-outline-variant p-5"><Button variant="secondary" disabled={mutation.isPending} onClick={onClose}>Hủy</Button><Button type="submit" loading={mutation.isPending}>Xác nhận thu hồi</Button></footer>
    </form>
  </TripDialog>;
}
