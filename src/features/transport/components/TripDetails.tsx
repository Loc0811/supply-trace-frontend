import { lazy, Suspense, useEffect, useId, useRef, useState, type KeyboardEvent } from 'react';
import { useIsMutating } from '@tanstack/react-query';
import { parseApiError } from '@core/api/problem';
import { useAuthStore } from '@core/auth/auth.store';
import { Button, LoadingSpinner, Pagination } from '@shared/components';
import { formatDateTime } from '@shared/utils/format';
import { useTrip, useTripEvents, useTripError } from '../api/trips.api';
import { useTripAssignments } from '../api/assignments.api';
import { DriverTripActions } from './DriverTripActions';
import { TripStateActions } from './TripStateActions';
import { TripStopsPanel } from './TripStopsPanel';
import { TripTransportPanel } from './TripTransportPanel';
import { TripTimeline } from './TripTimeline';
import { tripMethods, tripStatuses, type TripScope, type TripView } from '../types';

const TripMap = lazy(() => import('./TripMap'));
const opsSteps = [{ id: 1, label: '1. Điểm giao & Lô hàng' }, { id: 2, label: '2. Phương thức & Nhà xe' }, { id: 3, label: '3. Thực hiện & Hành trình' }] as const;
const workspaceSteps = [{ id: 1, label: 'Điểm giao & Lô hàng' }, { id: 3, label: 'Hành trình & Theo dõi' }] as const;
type Step = 1 | 2 | 3;

function failed(error: unknown, retry: () => void) {
  return <div className="space-y-3 p-5">
    <p className="text-sm text-on-surface-variant">{parseApiError(error).status === 403 ? 'Bạn không có quyền xem mục này.' : 'Chưa tải được dữ liệu.'}</p>
    {![403, 404].includes(parseApiError(error).status) && <Button variant="secondary" onClick={retry}>Thử lại</Button>}
  </div>;
}

function TripJourney({ scope, trip }: { scope: TripScope; trip: TripView }) {
  const [page, setPage] = useState(0), events = useTripEvents(scope, trip.id, page);
  useTripError(events.error);
  return <>
    {scope.kind === 'ops' && <DriverTripActions scope={scope} trip={trip} />}
    <div className="mt-6 grid items-start gap-6 xl:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)]">
      <Suspense fallback={<LoadingSpinner label="Đang tải bản đồ..." />}><TripMap scope={scope} trip={trip} /></Suspense>
      <section className="overflow-hidden rounded-md border border-outline-variant bg-white"><h2 className="p-5 text-lg font-semibold">Sự kiện chuyến</h2>
        {events.isError ? failed(events.error, () => void events.refetch()) : events.isPending ? <LoadingSpinner label="Đang tải sự kiện..." /> : <TripTimeline events={events.data.content} />}
        <div className="p-5"><Pagination page={page} totalPages={events.data?.totalPages ?? 0} onPageChange={setPage} /></div>
      </section>
    </div>
  </>;
}

export function TripDetails({ scope, id, onBack }: { scope: TripScope; id: string; onBack: () => void }) {
  const query = useTrip(scope, id), trip = query.data, uid = useId();
  const membershipId = useAuthStore((s) => s.actor?.company?.membershipId);
  const assignments = useTripAssignments(scope, id, !!membershipId && trip?.carrierCompanyId === scope.companyId && ['CARRIER_ASSIGNED', 'IN_TRANSIT'].includes(trip.status));
  const [selectedTab, setSelectedTab] = useState<Step | null>(null);
  const [selectedMethod, setSelectedMethod] = useState<keyof typeof tripMethods | null>(null);
  const tabButtons = useRef(new Map<Step, HTMLButtonElement>());
  const previousStatus = useRef(trip?.status);
  const organizer = scope.kind === 'ops' && trip?.organizerCompanyId === scope.companyId;
  const steps = scope.kind === 'ops' ? opsSteps : workspaceSteps;
  const currentAssignment = assignments.data?.find((a) => !a.endedAt);
  const driver = scope.kind === 'ops' && trip?.carrierCompanyId === scope.companyId && !!membershipId && currentAssignment?.driverMembershipId === membershipId && ['CARRIER_ASSIGNED', 'IN_TRANSIT'].includes(trip.status);
  const defaultTab: Step = scope.kind === 'workspace' || driver || ['IN_TRANSIT', 'COMPLETED', 'CANCELLED'].includes(trip?.status ?? '') ? 3 : organizer && trip?.status === 'DRAFT' ? 1 : 2;
  const tab = selectedTab && steps.some((step) => step.id === selectedTab) ? selectedTab : defaultTab;
  const pending = useIsMutating({ mutationKey: ['company', scope.companyId, 'transport'] }), busy = pending > 0 || query.isFetching;
  useTripError(query.error);
  useEffect(() => {
    if (organizer && previousStatus.current === 'DRAFT' && trip?.status === 'MANIFEST_LOCKED') {
      setSelectedTab((selected) => selected === null ? null : 2); tabButtons.current.get(2)?.focus();
    }
    previousStatus.current = trip?.status;
  }, [trip?.status, organizer]);
  const showTab = (step: Step, focus = false) => { setSelectedTab(step); if (focus) tabButtons.current.get(step)?.focus(); };
  const tabKeyDown = (event: KeyboardEvent<HTMLButtonElement>, step: Step) => {
    const index = steps.findIndex((item) => item.id === step), count = steps.length;
    const next = event.key === 'ArrowRight' ? steps[(index + 1) % count].id : event.key === 'ArrowLeft' ? steps[(index + count - 1) % count].id
      : event.key === 'Home' ? steps[0].id : event.key === 'End' ? steps[count - 1].id : null;
    if (next) { event.preventDefault(); showTab(next, true); }
  };
  if (query.isPending) return <LoadingSpinner label="Đang tải chuyến..." />;
  return <>
    <header className="mb-6 flex flex-wrap items-center justify-between gap-4">
      <h1 className="text-3xl font-bold wrap-anywhere">{trip ? 'Chuyến ' + trip.code : 'Chi tiết chuyến'}</h1>
      <div className="flex flex-wrap items-center gap-3">
        {trip && <fieldset disabled={busy}><TripStateActions scope={scope} trip={trip} action="cancel" /></fieldset>}
        <Button variant="secondary" onClick={onBack}>Về danh sách</Button>
      </div>
    </header>
    {query.isError || !trip ? failed(query.error, () => void query.refetch()) : <>
      <section className="grid gap-5 rounded-md border border-outline-variant bg-white p-5 sm:grid-cols-2">
        {[['Trạng thái', tripStatuses[trip.status] ?? trip.status], ['Hình thức', trip.selectionMethod ? tripMethods[trip.selectionMethod] : 'Chưa chọn'],
          ['Điểm lấy hàng', [trip.pickupSnapshot.name, trip.pickupSnapshot.address].filter(Boolean).join(' • ') || 'Chưa có thông tin'],
          ['Nhà xe', trip.carrierCompanyId === scope.companyId ? 'Công ty của bạn' : trip.carrierCompanyId ?? 'Chưa chọn'],
          ['Khởi hành', formatDateTime(trip.startedAt)], ['Hoàn tất', formatDateTime(trip.completedAt)]].map(([label, value]) =>
          <div key={label} className="min-w-0"><p className="text-sm text-on-surface-variant">{label}</p><p className="mt-2 font-semibold wrap-anywhere">{value}</p></div>)}
      </section>
      <div role="tablist" aria-label="Các mục chi tiết chuyến" className="mt-6 flex border-b border-outline-variant">
        {steps.map((step) => <button key={step.id} type="button" role="tab" id={uid + '-tab-' + step.id}
          aria-controls={uid + '-panel-' + step.id} aria-selected={tab === step.id} tabIndex={tab === step.id ? 0 : -1}
          ref={(element) => { if (element) tabButtons.current.set(step.id, element); else tabButtons.current.delete(step.id); }}
          onClick={() => showTab(step.id)} onKeyDown={(event) => tabKeyDown(event, step.id)}
          className={'min-h-14 flex-1 cursor-pointer border-b-2 px-3 py-4 text-sm font-semibold focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary sm:flex-none sm:px-6 '
            + (tab === step.id ? 'border-primary text-link' : 'border-transparent text-on-surface-variant hover:text-on-surface')}>{step.label}</button>)}
      </div>
      <div role="tabpanel" id={uid + '-panel-1'} aria-labelledby={uid + '-tab-1'} hidden={tab !== 1} tabIndex={0}>
        {tab === 1 && <>
          <TripStopsPanel scope={scope} trip={trip} fetching={query.isFetching} />
          {organizer && trip.status === 'DRAFT' && <fieldset disabled={busy} className="mt-5">
            <TripStateActions scope={scope} trip={trip} action="lock-manifest" />
          </fieldset>}
        </>}
      </div>
      {scope.kind === 'ops' && <div role="tabpanel" id={uid + '-panel-2'} aria-labelledby={uid + '-tab-2'} hidden={tab !== 2} tabIndex={0}>
        {tab === 2 &&
          <TripTransportPanel scope={scope} trip={trip} selectedMethod={selectedMethod ?? trip.selectionMethod}
            onSelectMethod={setSelectedMethod} onShowStops={() => showTab(1, true)} busy={busy} />
        }
      </div>}
      <div role="tabpanel" id={uid + '-panel-3'} aria-labelledby={uid + '-tab-3'} hidden={tab !== 3} tabIndex={0}>
        {tab === 3 && <TripJourney scope={scope} trip={trip} />}
      </div>
    </>}
  </>;
}

