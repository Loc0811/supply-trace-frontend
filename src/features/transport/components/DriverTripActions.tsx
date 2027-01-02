import { useCallback, useEffect, useRef, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { useAuthStore } from '@core/auth/auth.store';
import { getSessionVersion } from '@core/api/tokens';
import { parseApiError } from '@core/api/problem';
import { useUiStore } from '@core/ui/ui.store';
import { Button, ConfirmModal } from '@shared/components';
import { formatDateTime } from '@shared/utils/format';
import { useTripAssignments } from '../api/assignments.api';
import { readDriverPosition, sendDriverGps, watchDriverPosition } from '../api/execution.api';
import { tripKey, tripError, useTripCommand } from '../api/trips.api';
import type { GpsSample, TripAssignment, TripScope, TripStop, TripView } from '../types';

const configuredInterval = Number(import.meta.env.VITE_GPS_SEND_INTERVAL_MS?.trim() || 10000);
const gpsInterval = Math.max(3000, Number.isFinite(configuredInterval) && configuredInterval <= 2_147_483_647 ? configuredInterval : 10000);
const gpsTime = new Intl.DateTimeFormat('vi-VN', { hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: false });

const stopDisplayName = (stop: TripStop) => stop.destinationSnapshot.name ?? 'Điểm ' + stop.sequenceNumber;

export function DriverTripActions({ scope, trip }: { scope: TripScope; trip: TripView }) {
  const membership = useAuthStore((s) => s.actor?.company?.membershipId), client = useQueryClient();
  const assignments = useTripAssignments(scope, trip.id, scope.kind === 'ops' && trip.carrierCompanyId === scope.companyId);
  const current = assignments.data?.find((a) => !a.endedAt), mutation = useTripCommand(scope);
  const [position, setPosition] = useState<Omit<GpsSample, 'sampleId'> | null>(null);
  const [starting, setStarting] = useState(false);
  const [action, setAction] = useState('');
  const mounted = useRef(true), autoSending = useRef(false);
  useEffect(() => { mounted.current = true; return () => { mounted.current = false; }; }, []);
  const allowed = scope.kind === 'ops' && trip.carrierCompanyId === scope.companyId && !!current && current.driverMembershipId === membership && ['CARRIER_ASSIGNED', 'IN_TRANSIT'].includes(trip.status);
  const assignmentId = current?.id, tripId = trip.id;
  const stillDriver = useCallback(() => useAuthStore.getState().actor?.company?.membershipId === membership
    && client.getQueryData<TripAssignment[]>([...tripKey(scope), 'detail', tripId, 'assignments'])?.some((a) => !a.endedAt && a.id === assignmentId && a.driverMembershipId === membership) === true,
  [client, scope.kind, scope.companyId, scope.kind === 'workspace' ? scope.workspaceId : '', tripId, assignmentId, membership]);
  const runKey = trip.id + ':' + assignmentId + ':' + getSessionVersion();
  const [stoppedKey, setStoppedKey] = useState<string | null>(null);
  const [stopReason, setStopReason] = useState('');
  const [autoStatus, setAutoStatus] = useState({ pending: 0, updatedAt: '', inaccurate: false, message: '' });
  const automatic = allowed && trip.status === 'IN_TRANSIT' && stoppedKey !== runKey;

  useEffect(() => {
    if (!automatic) return;
    const session = getSessionVersion(), detailKey = [...tripKey(scope), 'detail', tripId];
    let active = true, queue: GpsSample[] = [], lastQueued = -Infinity, nextAttempt = 0;
    let clearWatch = () => {}, unsubscribeCache = () => {}, unsubscribeAuth = () => {}, clearPermission = () => {};
    let timer: ReturnType<typeof setTimeout> | undefined;
    const dispose = () => { if (!active) return; active = false; clearWatch(); if (timer) clearTimeout(timer); unsubscribeCache(); unsubscribeAuth(); clearPermission(); queue = []; };
    const stop = (reason: string, toastMessage?: string) => {
      if (!active) return;
      dispose();
      setStoppedKey(runKey);
      setStopReason(reason);
      if (toastMessage) useUiStore.getState().toastError(toastMessage);
    };
    const alive = () => {
      if (!active) return false;
      const latestTrip = client.getQueryData<TripView>(detailKey);
      if (session !== getSessionVersion() || !stillDriver() || latestTrip && latestTrip.status !== 'IN_TRANSIT') {
        dispose();
        return false;
      }
      return true;
    };
    const flush = async () => {
      if (!alive() || !queue.length) return;
      if (timer) clearTimeout(timer);
      if (autoSending.current || performance.now() < nextAttempt) {
        timer = setTimeout(() => { void flush(); }, autoSending.current ? gpsInterval : Math.max(1, nextAttempt - performance.now())); return;
      }
      autoSending.current = true; nextAttempt = performance.now() + gpsInterval;
      const batch = [...queue];
      try {
        await sendDriverGps(tripId, batch);
        if (!alive()) return;
        const sent = new Set(batch.map((s) => s.sampleId)); queue = queue.filter((s) => !sent.has(s.sampleId));
        setAutoStatus((s) => ({ ...s, pending: queue.length, updatedAt: gpsTime.format(new Date()), message: '' }));
      } catch (error) {
        if (!alive()) return;
        const problem = parseApiError(error);
        if (problem.status === 0 || problem.status === 503 || problem.status === 429 || problem.status >= 500) {
          nextAttempt = Math.max(nextAttempt, performance.now() + (problem.retryAfterSeconds ?? 0) * 1000);
          setAutoStatus((s) => ({ ...s, pending: queue.length, message: 'Chưa gửi được vị trí. Đang giữ mẫu để tự gửi lại.' }));
        } else {
          const message = problem.status === 401
            ? 'Phiên làm việc đã hết hạn. Đã dừng chia sẻ GPS tự động.'
            : 'Đã dừng chia sẻ GPS tự động. ' + tripError(error);
          stop(message, message);
        }
      } finally {
        autoSending.current = false;
        if (active && queue.length) { if (timer) clearTimeout(timer); timer = setTimeout(() => { void flush(); }, Math.max(1, nextAttempt - performance.now())); }
      }
    };
    setAutoStatus({ pending: 0, updatedAt: '', inaccurate: false, message: '' });
    setStopReason('');
    unsubscribeCache = client.getQueryCache().subscribe(() => { alive(); });
    unsubscribeAuth = useAuthStore.subscribe(() => { alive(); });
    try {
      clearWatch = watchDriverPosition((sample) => {
        if (!alive()) return;
        setPosition(sample);
        setAutoStatus((s) => ({ ...s, inaccurate: sample.accuracyMeters > 1000, message: '' }));
        if (sample.accuracyMeters > 1000 || performance.now() - lastQueued < gpsInterval) return;
        lastQueued = performance.now(); queue.push({ ...sample, sampleId: crypto.randomUUID() });
        if (queue.length > 50) queue.shift();
        setAutoStatus((s) => ({ ...s, pending: queue.length })); void flush();
      }, (error) => {
        if (!alive()) return;
        if (error.code === 1) stop(error.message + ' Đã dừng chia sẻ GPS tự động.', error.message + ' Đã dừng chia sẻ GPS tự động.');
        else setAutoStatus((s) => ({ ...s, message: error.message }));
      });
      if (!active) clearWatch();
      if (navigator.permissions) void navigator.permissions.query({ name: 'geolocation' }).then((permission) => {
        if (!active) return;
        const check = () => {
          if (permission.state === 'denied') {
            const message = 'Quyền vị trí đã bị tắt. Đã dừng chia sẻ GPS tự động.';
            stop(message, message);
          }
        };
        permission.addEventListener('change', check); clearPermission = () => permission.removeEventListener('change', check); check();
      }).catch(() => { /* watchPosition still reports permission errors on browsers without Permissions API. */ });
    } catch (error) {
      const message = (error as Error).message;
      stop(message, message);
    }
    return () => { dispose(); };
  }, [automatic, runKey, tripId, stillDriver, client, scope.kind, scope.companyId, scope.kind === 'workspace' ? scope.workspaceId : '']);

  if (!allowed) return null;

  const busy = starting || mutation.isPending;
  const visibleStops = [...trip.stops].filter((s) => s.status !== 'CANCELLED').sort((a, b) => a.sequenceNumber - b.sequenceNumber);
  const arriveStop = action.startsWith('stops/') ? visibleStops.find((s) => action === 'stops/' + s.id + '/arrive') : undefined;

  const gpsWarning = automatic && (autoStatus.inaccurate || !!autoStatus.message);
  const statusDotClass = !automatic ? 'bg-neutral-400' : gpsWarning ? 'bg-amber-500' : 'bg-emerald-500';
  const statusText = automatic
    ? autoStatus.inaccurate
      ? 'Sai số vượt 1.000 m, tạm chưa gửi mẫu GPS'
      : autoStatus.message
        || (autoStatus.updatedAt
          ? 'Đang tự động chia sẻ vị trí • Cập nhật lúc ' + autoStatus.updatedAt
          : 'Đang tự động chia sẻ vị trí • Đang chờ tín hiệu GPS')
    : stopReason || 'Đã tạm dừng chia sẻ vị trí GPS.';

  const toggleGps = () => {
    if (automatic) {
      setStoppedKey(runKey);
      setStopReason('Đã tạm dừng chia sẻ vị trí GPS.');
    } else {
      setStopReason('');
      setStoppedKey(null);
    }
  };

  const confirmAction = async () => {
    if (busy || !stillDriver() || !action) return;
    if (action === 'start') {
      const session = getSessionVersion();
      setStarting(true);
      let startPosition: Omit<GpsSample, 'sampleId'> | null = null;
      try {
        startPosition = await readDriverPosition(4000);
        if (mounted.current && session === getSessionVersion()) setPosition(startPosition);
      } catch {
        // Still allow starting the trip if geolocation is unavailable or denied.
      } finally {
        if (mounted.current) setStarting(false);
      }
      if (!mounted.current || session !== getSessionVersion() || !stillDriver()) return;
      mutation.mutate({
        id: trip.id,
        suffix: 'start',
        payload: startPosition ? { latitude: startPosition.latitude, longitude: startPosition.longitude } : {},
        successMessage: 'Đã bắt đầu chuyến.',
      }, {
        onSettled: (_, e, __, currentSession) => {
          if (currentSession !== getSessionVersion()) return;
          setAction('');
          if (e) {
            useUiStore.getState().toastError(parseApiError(e).status === 422
              ? 'Kiểm tra xe, tài xế đang được phân công và hàng hóa trước khi khởi hành.'
              : tripError(e));
          } else {
            setStoppedKey(null);
            setStopReason('');
          }
        },
      });
      return;
    }
    mutation.mutate({
      id: trip.id,
      suffix: action,
      successMessage: 'Đã báo đến điểm giao.',
    }, {
      onSettled: (_, e, __, session) => {
        if (session !== getSessionVersion()) return;
        setAction('');
        if (e) useUiStore.getState().toastError(tripError(e));
      },
    });
  };

  return <section className="mt-6 space-y-4 rounded-md border border-outline-variant bg-white p-5">
    <header className="flex flex-wrap items-start justify-between gap-3">
      <div className="space-y-1">
        <h2 className="text-lg font-semibold">Thao tác tài xế</h2>
        <p className="text-sm text-on-surface-variant">Đối chiếu hàng và điểm giao trước khi thao tác. GPS chỉ phục vụ theo dõi vị trí, không tự xác nhận nhận hàng.</p>
      </div>
      {trip.status === 'IN_TRANSIT' && (
        <Button variant="secondary" aria-pressed={!automatic} onClick={toggleGps}>
          {automatic ? 'Tạm dừng GPS' : 'Bật lại GPS'}
        </Button>
      )}
    </header>

    {trip.status === 'CARRIER_ASSIGNED' ? (
      <div className="flex flex-wrap gap-3">
        <Button disabled={busy} loading={starting} onClick={() => setAction('start')}>Đã lấy hàng • Bắt đầu chuyến</Button>
      </div>
    ) : (
      <>
        <div role="status" className="rounded-md border border-outline-variant bg-surface px-4 py-3 text-sm">
          <div className="flex items-center gap-2.5 font-medium text-on-surface">
            <span aria-hidden="true" className={'size-2.5 shrink-0 rounded-full ' + statusDotClass} />
            <span>{statusText}{automatic && autoStatus.pending > 0 ? ' • ' + autoStatus.pending + ' mẫu chờ' : ''}</span>
          </div>
          {position && (
            <p className="mt-1.5 pl-5 text-xs text-on-surface-variant">
              Vị trí gần nhất: {position.latitude}, {position.longitude} • Sai số {Math.round(position.accuracyMeters)} m
            </p>
          )}
        </div>

        <div className="space-y-3">
          {visibleStops.length >= 2 && (
            <p className="text-xs text-on-surface-variant">
              Thứ tự đánh số chỉ là lộ trình dự kiến — bạn có thể báo đến bất kỳ kho nào tới trước theo thực tế.
            </p>
          )}
          <ul className="divide-y divide-outline-variant rounded-md border border-outline-variant">
            {visibleStops.map((s) => (
              <li key={s.id} className="flex flex-wrap items-center justify-between gap-3 px-4 py-3">
                <div className="flex min-w-0 items-start gap-3">
                  <span className="grid size-8 shrink-0 place-items-center rounded-full bg-surface text-xs font-bold text-on-surface">
                    {String(s.sequenceNumber).padStart(2, '0')}
                  </span>
                  <div className="min-w-0">
                    <p className="font-semibold wrap-anywhere">{stopDisplayName(s)}</p>
                    {s.destinationSnapshot.address && (
                      <p className="mt-0.5 text-xs text-on-surface-variant wrap-anywhere">{s.destinationSnapshot.address}</p>
                    )}
                  </div>
                </div>
                <div className="shrink-0 text-right">
                  {s.status === 'PENDING' ? (
                    <Button disabled={busy} onClick={() => setAction('stops/' + s.id + '/arrive')}>Báo đến</Button>
                  ) : s.status === 'ARRIVED' ? (
                    <div className="space-y-0.5">
                      <span className="inline-flex items-center rounded-full bg-sky-100 px-2.5 py-0.5 text-xs font-medium text-sky-800">
                        Đã báo đến{s.arrivedAt ? ' • ' + formatDateTime(s.arrivedAt) : ''}
                      </span>
                      <p className="text-xs text-on-surface-variant">Chờ kho nhận hàng</p>
                    </div>
                  ) : (
                    <span className="inline-flex items-center rounded-full bg-emerald-100 px-2.5 py-0.5 text-xs font-medium text-emerald-800">
                      Đã giao xong{s.completedAt ? ' • ' + formatDateTime(s.completedAt) : ''}
                    </span>
                  )}
                </div>
              </li>
            ))}
          </ul>
        </div>
      </>
    )}

    <ConfirmModal
      isOpen={!!action}
      title={action === 'start' ? 'Xác nhận đã lấy hàng và khởi hành?' : `Xác nhận đã đến ${arriveStop ? stopDisplayName(arriveStop) : 'điểm giao'}?`}
      description={action === 'start'
        ? 'Các lô hàng sẽ chuyển sang trạng thái đang giao và hệ thống sẽ tự động bật chia sẻ vị trí GPS trong suốt hành trình.'
        : 'Hệ thống sẽ thông báo cho kho nhận hàng. Bên nhận vẫn cần kiểm tra và lập phiếu nhận hàng để hoàn tất điểm giao này.'}
      confirmLabel="Xác nhận"
      variant="primary"
      isPending={busy}
      onClose={() => { if (!busy) setAction(''); }}
      onConfirm={() => void confirmAction()}
    />
  </section>;
}
