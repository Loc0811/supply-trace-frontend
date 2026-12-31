import { useState } from 'react';
import { parseApiError } from '@core/api/problem';
import { Button, Input, Pagination, Table, type TableColumn } from '@shared/components';
import { normalizeSearchText } from '@shared/utils/search';
import { formatDateTime, formatQuantity } from '@shared/utils/format';
import { useTransportMarket } from '../api/market.api';
import { useTripError } from '../api/trips.api';
import type { TransportMarketTrip } from '../types';
import { TransportBidForm } from './TransportBidForm';
import { formatMarketDistance } from './MarketRoutePreview';

export function TransportMarketList({ companyId }: { companyId: string }) {
  const query = useTransportMarket(companyId), [search, setSearch] = useState(''), [page, setPage] = useState(0), [selected, setSelected] = useState<TransportMarketTrip | null>(null);
  useTripError(query.error);
  const term = normalizeSearchText(search), rows = (query.data ?? []).filter((t) => normalizeSearchText([
    t.tripId, t.tripCode, t.pickupProvince, t.pickup?.address, t.pickup?.province, ...t.destinationProvinces,
    ...(t.stops ?? []).flatMap((s) => [s.address, s.province]),
  ].join(' ')).includes(term));
  const totalPages = Math.ceil(rows.length / 10), activePage = Math.min(page, Math.max(0, totalPages - 1));
  const columns: TableColumn<TransportMarketTrip>[] = [
    { key: 'trip', title: 'Chuyến', className: 'min-w-36', render: (t) => <span className="wrap-anywhere">{t.tripCode ?? t.tripId}</span> },
    { key: 'pickup', title: 'Tỉnh lấy hàng', render: (t) => t.pickupProvince ?? 'Chưa có thông tin' },
    { key: 'destinations', title: 'Tỉnh giao hàng', render: (t) => t.destinationProvinces.join(', ') || 'Chưa có thông tin' },
    { key: 'stops', title: 'Điểm giao', render: (t) => t.stopCount },
    { key: 'weight', title: 'Tổng tải', render: (t) => formatQuantity(t.transportWeightKg, 'kg') },
    { key: 'distance', title: 'Quãng đường ước tính', className: 'whitespace-nowrap', render: (t) => formatMarketDistance(t.estimatedDistanceKm) },
    { key: 'deadline', title: 'Hạn báo giá', render: (t) => formatDateTime(t.bidDeadline) },
    { key: 'actions', title: 'Thao tác', render: (t) => <Button variant="secondary" disabled={Date.parse(t.bidDeadline) <= Date.now()} onClick={() => setSelected(t)}>Xem & Chào giá</Button> },
  ];
  return <section className="mb-6 overflow-hidden rounded-md border border-outline-variant bg-white">
    <header className="space-y-4 p-5"><h2 className="text-lg font-semibold">Chuyến mở thầu</h2><Input label="Tìm nơi lấy, nơi giao hoặc mã chuyến" type="search" value={search} onChange={(e) => { setSearch(e.target.value); setPage(0); }} />
      <p className="text-sm text-on-surface-variant">Thông tin khách nhận và giá hàng được giữ kín trên sàn mở.</p></header>
    <Table caption="Chuyến công khai nhận báo giá" columns={columns} dataSource={rows.slice(activePage * 10, activePage * 10 + 10)} rowKey={(t) => t.tripId} loading={query.isPending}
      error={query.isError ? 'Chưa tải được chuyến mở thầu.' : undefined} onRetry={parseApiError(query.error).status === 403 ? undefined : () => void query.refetch()} emptyText="Chưa có chuyến phù hợp." />
    <footer className="p-5"><Pagination page={activePage} totalPages={totalPages} onPageChange={setPage} /></footer>
    {selected && <TransportBidForm scope={{ kind: 'ops', companyId }} trip={selected} onClose={() => setSelected(null)} />}
  </section>;
}
