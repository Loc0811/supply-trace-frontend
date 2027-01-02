import { parseApiError } from '@core/api/problem';
import { useAuthStore } from '@core/auth/auth.store';
import { Button, Pagination, Table, type TableColumn } from '@shared/components';
import { IconButton } from '@shared/components/IconButton';
import { formatCurrencyVnd, formatDateTime } from '@shared/utils/format';
import { Eye } from 'lucide-react';
import { useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { useMyTransportInvitations } from '../api/selection.api';
import { useTripError } from '../api/trips.api';
import { MarketRoutePreview, MarketRouteSummary } from '../components/MarketRoutePreview';
import { TransportInvitationActions } from '../components/TransportInvitationPanel';
import { TransportMarketList } from '../components/TransportMarketList';
import { TripDialog } from '../components/TripForm';
import { invitationStatuses, type TransportInvitation } from '../types';

export function TransportMarketPage() {
  const companyId = useAuthStore((s) => s.actor?.company?.companyId);
  return companyId ? <Market key={companyId} companyId={companyId} /> : null;
}
function Market({ companyId }: { companyId: string }) {
  const [params, setParams] = useSearchParams(), tab = params.get('tab') === 'invitations' ? 'invitations' : 'trips';
  return <>
    <h1 className="mb-6 text-3xl font-bold">Sàn & lời mời vận tải</h1>
    <nav aria-label="Điều hướng sàn và lời mời vận tải" className="mb-6 flex flex-wrap gap-3">
      {([['trips', 'Chuyến mở thầu'], ['invitations', 'Lời mời trực tiếp']] as const).map(([value, label]) =>
        <Button key={value} variant={tab === value ? 'primary' : 'secondary'} aria-pressed={tab === value} onClick={() => {
          const next = new URLSearchParams(params); next.set('tab', value); setParams(next);
        }}>{label}</Button>)}
    </nav>
    {tab === 'trips' ? <TransportMarketList companyId={companyId} /> : <DirectInvitations companyId={companyId} />}
  </>;
}
function DirectInvitations({ companyId }: { companyId: string }) {
  const [page, setPage] = useState(0), query = useMyTransportInvitations(companyId, page);
  const [viewing, setViewing] = useState<TransportInvitation | null>(null);
  useTripError(query.error);
  const columns: TableColumn<TransportInvitation>[] = [
    { key: 'trip', title: 'Chuyến', className: 'min-w-36', render: (i) => i.status === 'ACCEPTED' ? <Link className="text-link underline wrap-anywhere" to={'/home/transport/trips?trip=' + i.tripId}>{i.tripCode ?? i.tripId}</Link> : <span className="wrap-anywhere">{i.tripCode ?? i.tripId}</span> },
    { key: 'route', title: 'Lộ trình & Tải', render: (i) => <MarketRouteSummary route={i} /> },
    { key: 'price', title: 'Giá trọn chuyến', className: 'whitespace-nowrap', render: (i) => formatCurrencyVnd(i.offeredPrice) },
    { key: 'expiry', title: 'Hạn phản hồi', className: 'whitespace-nowrap', render: (i) => formatDateTime(i.expiresAt) },
    { key: 'state', title: 'Trạng thái', className: 'whitespace-nowrap', render: (i) => invitationStatuses[i.status === 'PENDING' && Date.parse(i.expiresAt) <= Date.now() ? 'EXPIRED' : i.status] ?? i.status },
    { key: 'actions', title: 'Thao tác', className: "", render: (i) => <div className="flex flex-wrap gap-2">
      <IconButton label={"Xem lộ trình"} variant={'neutral'} onClick={() => setViewing(i)}><Eye aria-hidden="true" /></IconButton>
      <TransportInvitationActions scope={{ kind: 'ops', companyId }} invitation={i} />
    </div> },
  ];
  return <><section className="overflow-hidden rounded-md border border-outline-variant bg-white"><h2 className="p-5 text-lg font-semibold">Lời mời trực tiếp</h2>
      <Table caption="Lời mời dành cho công ty" columns={columns} dataSource={query.data?.content ?? []} rowKey={(i) => i.id} loading={query.isPending} error={query.isError ? 'Chưa tải được lời mời.' : undefined}
        onRetry={parseApiError(query.error).status === 403 ? undefined : () => void query.refetch()} emptyText="Chưa có lời mời vận chuyển." />
      <footer className="p-5"><Pagination page={page} totalPages={query.data?.totalPages ?? 0} onPageChange={setPage} /></footer>
    </section>
    {viewing && <TripDialog title={'Lộ trình • ' + (viewing.tripCode ?? viewing.tripId)} onClose={() => setViewing(null)}>
      <div className="p-5"><MarketRoutePreview route={viewing} /></div>
      <footer className="border-t border-outline-variant p-5"><Button variant="secondary" onClick={() => setViewing(null)}>Đóng</Button></footer>
    </TripDialog>}
  </>;
}
