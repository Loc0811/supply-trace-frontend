import { Button } from '@shared/components';
import { InternalTransportPanel } from './InternalTransportPanel';
import { TransportInvitationPanel } from './TransportInvitationPanel';
import { TransportBiddingPanel } from './TransportBiddingPanel';
import { TransportAwardPanel } from './TransportAwardPanel';
import { TripAssignmentPanel } from './TripAssignmentForm';
import type { TripScope, TripView, tripMethods } from '../types';

const methods = [
  { value: 'INTERNAL', label: 'Tự vận chuyển' },
  { value: 'DIRECT', label: 'Mời nhà xe trực tiếp' },
  { value: 'BIDDING', label: 'Đấu thầu vận tải' },
] as const;

export function TripTransportPanel({ scope, trip, selectedMethod, onSelectMethod, onShowStops, busy }: {
  scope: TripScope; trip: TripView; selectedMethod: keyof typeof tripMethods | null;
  onSelectMethod: (method: keyof typeof tripMethods) => void; onShowStops: () => void; busy: boolean;
}) {
  const organizer = scope.kind === 'ops' && trip.organizerCompanyId === scope.companyId;
  const choosing = organizer && trip.status === 'MANIFEST_LOCKED';
  const method = trip.status === 'MANIFEST_LOCKED' ? selectedMethod : trip.status === 'OPEN_DIRECT' ? 'DIRECT'
    : ['OPEN_FOR_BIDDING', 'BIDDING_CLOSED'].includes(trip.status) ? 'BIDDING' : trip.selectionMethod;
  if (trip.status === 'DRAFT') return <section className="mt-6 space-y-4 rounded-md border border-outline-variant bg-white p-5">
    <p className="text-sm text-on-surface-variant">Hoàn tất điểm giao, xếp lô hàng và bấm Chốt danh sách hàng ở Bước 1 trước khi chọn phương thức vận chuyển.</p>
    <Button variant="secondary" onClick={onShowStops}>Quay lại Bước 1</Button>
  </section>;
  return <>
    {choosing && <section className="mt-6 space-y-4 rounded-md border border-outline-variant bg-white p-5">
      <h2 className="text-lg font-semibold">Phương thức vận chuyển</h2>
      <p className="text-sm text-on-surface-variant">Chọn cách bố trí vận chuyển cho danh sách hàng đã chốt.</p>
      <fieldset disabled={busy} className="grid gap-3 sm:grid-cols-3"><legend className="sr-only">Chọn phương thức vận chuyển</legend>
        {methods.map((item) => <button key={item.value} type="button" aria-pressed={selectedMethod === item.value}
          onClick={() => onSelectMethod(item.value)}
          className={'min-h-14 rounded-md border px-4 py-3 text-left font-semibold enabled:cursor-pointer enabled:hover:border-primary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary disabled:opacity-60 '
            + (selectedMethod === item.value ? 'border-primary bg-primary-container text-on-surface' : 'border-outline-variant bg-white text-on-surface-variant')}>{item.label}</button>)}
      </fieldset>
    </section>}
    {method === 'INTERNAL' && <InternalTransportPanel scope={scope} trip={trip} selected={choosing} />}
    {method === 'DIRECT' && <TransportInvitationPanel scope={scope} trip={trip} selected={choosing} />}
    <TransportBiddingPanel scope={scope} trip={trip} selected={choosing && method === 'BIDDING'} />
    {scope.kind === 'ops' && <>
      {trip.selectionMethod && <TransportAwardPanel scope={scope} trip={trip} />}
      <TripAssignmentPanel scope={scope} trip={trip} />
    </>}
  </>;
}
