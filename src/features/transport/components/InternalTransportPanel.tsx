import { useState } from 'react';
import { useAuthStore } from '@core/auth/auth.store';
import { getSessionVersion } from '@core/api/tokens';
import { parseApiError } from '@core/api/problem';
import { useUiStore } from '@core/ui/ui.store';
import { Button, ConfirmModal } from '@shared/components';
import { useTransportSelectionMutation } from '../api/selection.api';
import { tripError } from '../api/trips.api';
import type { TripScope, TripView } from '../types';

export function InternalTransportPanel({ scope, trip, selected = false }: { scope: TripScope; trip: TripView; selected?: boolean }) {
  const [open, setOpen] = useState(false), mutation = useTransportSelectionMutation(scope);
  const transport = useAuthStore((s) => s.actor?.bundles.includes('TRANSPORT'));
  if (scope.kind !== 'ops' || trip.organizerCompanyId !== scope.companyId || ['DRAFT', 'CANCELLED'].includes(trip.status)
    || (trip.status === 'MANIFEST_LOCKED' ? !selected : trip.selectionMethod !== 'INTERNAL')) return null;
  return <section className="mt-6 space-y-4 rounded-md border border-outline-variant bg-white p-5">
    <h2 className="text-lg font-semibold">Xe nội bộ</h2>
    <p className="text-sm text-on-surface-variant">Đơn vị tổ chức tự bố trí phương tiện và tài xế.</p>
    {trip.carrierCompanyId ? <p className="text-sm wrap-anywhere">Công ty vận chuyển • {trip.carrierCompanyId === scope.companyId ? 'Công ty của bạn' : trip.carrierCompanyId}</p> : <>
      {!transport && <p className="text-sm text-on-surface-variant">Cần bật gói Vận tải cho công ty trước khi dùng đội xe nội bộ.</p>}
      <Button disabled={!transport || trip.status !== 'MANIFEST_LOCKED' || mutation.isPending} onClick={() => setOpen(true)}>Xác nhận dùng xe nội bộ</Button>
    </>}
    <ConfirmModal isOpen={open} title="Dùng đội xe nội bộ?" description="Công ty của bạn sẽ vận chuyển chuyến này. Bước tiếp theo là phân công xe và tài xế."
      confirmLabel="Dùng xe nội bộ" variant="primary" isPending={mutation.isPending} onClose={() => setOpen(false)} onConfirm={() => {
        if (mutation.isPending || trip.status !== 'MANIFEST_LOCKED' || !transport) return;
        mutation.mutate({ id: trip.id, suffix: 'dispatch-internal', successMessage: 'Đã chọn đội xe nội bộ.' }, {
          onSettled: (_, error, __, session) => {
            if (session !== getSessionVersion()) return;
            setOpen(false);
            if (error) useUiStore.getState().toastError(parseApiError(error).status === 422 ? 'Công ty cần gói Vận tải đang hoạt động để tự vận chuyển.' : tripError(error));
          },
        });
      }} />
  </section>;
}
