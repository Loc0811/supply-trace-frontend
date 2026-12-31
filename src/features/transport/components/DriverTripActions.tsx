import { useCallback, useEffect, useRef, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { useAuthStore } from '@core/auth/auth.store';
import { getSessionVersion } from '@core/api/tokens';
import { parseApiError } from '@core/api/problem';
import { useUiStore } from '@core/ui/ui.store';
import { Button, ConfirmModal } from '@shared/components';
import { useTripAssignments } from '../api/assignments.api';
import { readDriverPosition, sendDriverGps, watchDriverPosition } from '../api/execution.api';
import { tripKey, tripError, useTripCommand } from '../api/trips.api';
import type { GpsSample, TripAssignment, TripScope, TripView } from '../types';

const configuredInterval = Number(import.meta.env.VITE_GPS_SEND_INTERVAL_MS?.trim() || 10000);
const gpsInterval = Math.max(3000, Number.isFinite(configuredInterval) && configuredInterval <= 2_147_483_647 ? configuredInterval : 10000);
const gpsTime = new Intl.DateTimeFormat('vi-VN', { hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: false });

export function DriverTripActions({ scope, trip }: { scope: TripScope; trip: TripView }) {
  const membership = useAuthStore((s) => s.actor?.company?.membershipId), client = useQueryClient();
  const assignments = useTripAssignments(scope, trip.id, scope.kind === 'ops' && trip.carrierCompanyId === scope.companyId);
  const current = assignments.data?.find((a) => !a.endedAt), mutation = useTripCommand(scope);
  const [reading, setReading] = useState(false), [position, setPosition] = useState<Omit<GpsSample, 'sampleId'> | null>(null), [gps, setGps] = useState<GpsSample | null>(null), [action, setAction] = useState('');
  const mounted = useRef(true), request = useRef(0), autoSending = useRef(false);
  useEffect(() => { mounted.current = true; return () => { mounted.current = false; request.current++; }; }, []);
  const allowed = scope.kind === 'ops' && trip.carrierCompanyId === scope.companyId && !!current && current.driverMembershipId === membership && ['CARRIER_ASSIGNED', 'IN_TRANSIT'].includes(trip.status);
  const assignmentId = current?.id, tripId = trip.id;
  const stillDriver = useCallback(() => useAuthStore.getState().actor?.company?.membershipId === membership
    && client.getQueryData<TripAssignment[]>([...tripKey(scope), 'detail', tripId, 'assignments'])?.some((a) => !a.endedAt && a.id === assignmentId && a.driverMembershipId === membership) === true,
  [client, scope.kind, scope.companyId, scope.kind === 'workspace' ? scope.workspaceId : '', tripId, assignmentId, membership]);
  const runKey = trip.id + ':' + assignmentId + ':' + getSessionVersion();
  const [autoKey, setAutoKey] = useState<string | null>(null);
  const [autoStatus, setAutoStatus] = useState({ pending: 0, updatedAt: '', inaccurate: false, message: '' });
  const automatic = allowed && trip.status === 'IN_TRANSIT' && autoKey === runKey;
  useEffect(() => {
    if (!automatic) return;
    const session = getSessionVersion(), detailKey = [...tripKey(scope), 'detail', tripId];
    let active = true, queue: GpsSample[] = [], lastQueued = -Infinity, nextAttempt = 0;
    let clearWatch = () => {}, unsubscribeCache = () => {}, unsubscribeAuth = () => {}, clearPermission = () => {};
    let timer: ReturnType<typeof setTimeout> | undefined;
    const dispose = () => { if (!active) return; active = false; clearWatch(); if (timer) clearTimeout(timer); unsubscribeCache(); unsubscribeAuth(); clearPermission(); queue = []; };
    const stop = (message?: string) => {
      if (!active) return; dispose(); setAutoKey(null);
      if (message) useUiStore.getState().toastError(message);
    };
    const alive = () => {
      if (!active) return false;
      const latestTrip = client.getQueryData<TripView>(detailKey);
      if (session !== getSessionVersion() || !stillDriver() || latestTrip && latestTrip.status !== 'IN_TRANSIT') { stop(); return false; }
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
        } else stop(problem.status === 401 ? 'Phiên làm việc đã hết hạn. Đã dừng chia sẻ GPS tự động.' : 'Đã dừng chia sẻ GPS tự động. ' + tripError(error));
      } finally {
        autoSending.current = false;
        if (active && queue.length) { if (timer) clearTimeout(timer); timer = setTimeout(() => { void flush(); }, Math.max(1, nextAttempt - performance.now())); }
      }
    };
    setAutoStatus({ pending: 0, updatedAt: '', inaccurate: false, message: '' });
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
        if (error.code === 1) stop(error.message + ' Đã dừng chia sẻ GPS tự động.');
        else setAutoStatus((s) => ({ ...s, message: error.message }));
      });
      if (!active) clearWatch();
      if (navigator.permissions) void navigator.permissions.query({ name: 'geolocation' }).then((permission) => {
        if (!active) return;
        const check = () => { if (permission.state === 'denied') stop('Quyền vị trí đã bị tắt. Đã dừng chia sẻ GPS tự động.'); };
        permission.addEventListener('change', check); clearPermission = () => permission.removeEventListener('change', check); check();
      }).catch(() => { /* watchPosition still reports permission errors on browsers without Permissions API. */ });
    } catch (error) { stop((error as Error).message); }
    return () => { dispose(); if (mounted.current) setAutoKey((key) => key === runKey ? null : key); };
  }, [automatic, runKey, tripId, stillDriver, client, scope.kind, scope.companyId, scope.kind === 'workspace' ? scope.workspaceId : '']);
  if (!allowed) return null;
  const capture = async () => {
    const session = getSessionVersion(), seq = ++request.current;
    setGps(null);
    setReading(true);
    try {
      const p = await readDriverPosition();
      if (!mounted.current || seq !== request.current || session !== getSessionVersion() || !stillDriver()) return null;
      setPosition(p);
      if (p.accuracyMeters > 1000) useUiStore.getState().toastWarning('Sai số vị trí vượt 1.000 m. Hệ thống sẽ bỏ qua mẫu GPS này trên bản đồ.');
      else if (p.accuracyMeters > 100) useUiStore.getState().toastWarning('Vị trí có sai số trên 100 m. Hãy kiểm tra trước khi gửi.');
      return p;
    } catch (e) {
      if (mounted.current && seq === request.current && session === getSessionVersion()) useUiStore.getState().toastError((e as Error).message);
      return null;
    } finally { if (mounted.current && seq === request.current && session === getSessionVersion()) setReading(false); }
  };
  const send = (sample: GpsSample) => mutation.mutate({ id: trip.id, suffix: 'gps', payload: sample, successMessage: 'Máy chủ đã tiếp nhận mẫu GPS. Vị trí sẽ cập nhật sau khi xử lý.' }, {
    onSuccess: (_, __, session) => { if (session === getSessionVersion()) { setGps(null); setPosition(null); } },
    onError: (e, _, session) => {
      if (session !== getSessionVersion()) return;
      const unavailable = parseApiError(e).status === 503;
      setGps(unavailable ? sample : null);
      useUiStore.getState().toastError(unavailable ? 'Chưa tiếp nhận GPS. Bấm thử gửi lại để dùng đúng mẫu vị trí này.' : tripError(e));
    },
  });
  const busy = reading || mutation.isPending;
  return <section className="mt-6 space-y-4 rounded-md border border-outline-variant bg-white p-5">
    <h2 className="text-lg font-semibold">Thao tác tài xế</h2>
    <p className="text-sm text-on-surface-variant">Đối chiếu hàng và điểm giao trước khi thao tác. GPS không tự xác nhận nhận hàng hoặc hoàn tất chuyến.</p>
    {position && <p className="text-sm">Vị trí {position.latitude}, {position.longitude} • Sai số {Math.round(position.accuracyMeters)} m</p>}
    {automatic && <p role="status" className="text-sm text-on-surface-variant">{autoStatus.inaccurate ? 'Sai số vượt 1.000 m, tạm chưa gửi' : autoStatus.message
      || (autoStatus.updatedAt ? 'Đang tự động chia sẻ vị trí • Cập nhật lúc ' + autoStatus.updatedAt : 'Đang tự động chia sẻ vị trí • Đang chờ tín hiệu GPS')}{autoStatus.pending > 0 ? ' • ' + autoStatus.pending + ' mẫu chờ' : ''}</p>}
    <div className="flex flex-wrap gap-3">
      <Button variant="secondary" loading={reading} disabled={mutation.isPending} onClick={() => void capture()}>Lấy vị trí hiện tại</Button>
      {trip.status === 'CARRIER_ASSIGNED' ? <Button disabled={busy} onClick={() => setAction('start')}>Đã lấy hàng • Bắt đầu chuyến</Button> : <>
        <Button variant="secondary" aria-pressed={automatic} onClick={() => setAutoKey(automatic ? null : runKey)}>{automatic ? 'Dừng chia sẻ GPS tự động' : 'Bật chia sẻ GPS tự động'}</Button>
        <Button loading={mutation.isPending && mutation.variables?.suffix === 'gps'} disabled={reading} onClick={async () => {
          if (busy) return;
          const p = gps ?? position ?? await capture(); if (!p || !stillDriver()) return;
          const sample: GpsSample = gps ?? { ...p, sampleId: crypto.randomUUID() }; send(sample);
        }}>{gps ? 'Thử gửi lại GPS' : 'Gửi GPS hiện tại'}</Button>
        {trip.stops.filter((s) => s.status === 'PENDING').map((s) => <Button key={s.id} variant="secondary" disabled={busy} onClick={() => setAction('stops/' + s.id + '/arrive')}>Báo đến • {s.destinationSnapshot.name ?? 'Điểm ' + s.sequenceNumber}</Button>)}
      </>}
    </div>
    <ConfirmModal isOpen={!!action} title={action === 'start' ? 'Xác nhận đã lấy hàng và khởi hành?' : 'Đã đến điểm giao?'}
      description={action === 'start' ? position ? 'Gửi kèm tọa độ đã lấy. Các lô sẽ chuyển sang đang vận chuyển.' : 'Chưa có vị trí GPS. Bạn vẫn có thể bắt đầu chuyến sau khi đã đối chiếu hàng.' : 'Chỉ ghi nhận đã đến điểm giao. Bên nhận vẫn cần xác nhận số lượng và ảnh giao nhận.'}
      confirmLabel="Xác nhận" variant="primary" isPending={mutation.isPending} onClose={() => setAction('')} onConfirm={() => {
        if (busy || !stillDriver() || !action) return;
        mutation.mutate({ id: trip.id, suffix: action, ...(action === 'start' ? { payload: position ? { latitude: position.latitude, longitude: position.longitude } : {} } : {}), successMessage: action === 'start' ? 'Đã bắt đầu chuyến.' : 'Đã báo đến điểm giao.' }, {
          onSettled: (_, e, __, session) => { if (session !== getSessionVersion()) return; setAction(''); if (e) useUiStore.getState().toastError(parseApiError(e).status === 422 ? 'Kiểm tra xe, tài xế đang được phân công và hàng hóa trước khi khởi hành.' : tripError(e)); },
        });
      }} />
  </section>;
}
