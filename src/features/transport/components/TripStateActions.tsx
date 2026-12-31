import { useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { getSessionVersion } from '@core/api/tokens';
import { parseApiError } from '@core/api/problem';
import { useUiStore } from '@core/ui/ui.store';
import { Button, ConfirmModal } from '@shared/components';
import { tripKey, tripError, useTripCommand } from '../api/trips.api';
import type { TripScope, TripView } from '../types';

export function TripStateActions({ scope, trip, action }: { scope: TripScope; trip: TripView; action: 'lock-manifest' | 'cancel' }) {
  const [open, setOpen] = useState(false);
  const mutation = useTripCommand<TripView | undefined>(scope), client = useQueryClient();
  if (scope.kind !== 'ops' || trip.organizerCompanyId !== scope.companyId || ['IN_TRANSIT', 'COMPLETED', 'CANCELLED'].includes(trip.status)
    || action === 'lock-manifest' && trip.status !== 'DRAFT') return null;
  const complete = trip.stops.length > 0 && trip.stops.every((s) => trip.cargo.some((c) => c.stopId === s.id));
  return <div className="space-y-3">
    <Button variant={action === 'cancel' ? 'secondary' : 'primary'} className={action === 'cancel' ? 'text-error' : undefined}
      disabled={mutation.isPending || action === 'lock-manifest' && !complete} onClick={() => setOpen(true)}>{action === 'cancel' ? 'Hủy chuyến' : 'Chốt danh sách hàng'}</Button>
    {action === 'lock-manifest' && !complete && <p className="text-sm text-on-surface-variant">Thêm ít nhất một điểm giao và gắn lô vào từng điểm trước khi chốt.</p>}
    <ConfirmModal isOpen={open} title={action === 'cancel' ? 'Hủy chuyến?' : 'Chốt danh sách hàng?'}
      variant={action === 'cancel' ? 'danger' : 'primary'}
      description={action === 'cancel' ? 'Các lô sẽ được giải phóng để tổ chức chuyến khác. Bạn không thể khôi phục chuyến đã hủy.' : 'Điểm lấy, điểm giao và danh sách hàng được chốt. Sau khi chốt, bạn không thể thêm hoặc gỡ lô.'}
      confirmLabel={action === 'cancel' ? 'Hủy chuyến' : 'Xác nhận chốt'} isPending={mutation.isPending} onClose={() => setOpen(false)} onConfirm={() => {
        if (mutation.isPending || action === 'lock-manifest' && !complete) return;
        const current = action;
        mutation.mutate({ id: trip.id, suffix: current, successMessage: current === 'cancel' ? 'Đã hủy chuyến và giải phóng lô.' : 'Đã chốt danh sách hàng.' }, {
          onSuccess: (data, _, session) => {
            if (session !== getSessionVersion()) return;
            client.setQueryData([...tripKey(scope), 'detail', trip.id], current === 'cancel' ? { ...trip, status: 'CANCELLED' } : data);
            setOpen(false);
          },
          onError: (e, _, session) => {
            if (session !== getSessionVersion()) return;
            setOpen(false);
            useUiStore.getState().toastError(parseApiError(e).status === 422 ? 'Kiểm tra địa điểm đang hoạt động và lô tại từng điểm giao trước khi chốt.' : tripError(e));
          },
        });
      }} />
  </div>;
}
