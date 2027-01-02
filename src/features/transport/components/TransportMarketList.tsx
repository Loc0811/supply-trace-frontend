import { parseApiError } from '@core/api/problem';
import { Input, Pagination, Table, type TableColumn } from '@shared/components';
import { IconButton } from '@shared/components/IconButton';
import { useDebouncedValue } from '@shared/hooks/useDebouncedValue';
import { useServerPagination } from '@shared/hooks/useServerPagination';
import { formatDateTime, formatQuantity } from '@shared/utils/format';
import { HandCoins } from 'lucide-react';
import { useState } from 'react';
import { useTransportMarket } from '../api/market.api';
import { useTripError } from '../api/trips.api';
import type { TransportMarketTrip } from '../types';
import { formatMarketDistance } from './MarketRoutePreview';
import { TransportBidForm } from './TransportBidForm';

export function TransportMarketList({ companyId }: { companyId: string }) {
  const [search, setSearch] = useState(''), [selected, setSelected] = useState<TransportMarketTrip | null>(null);
  const q = useDebouncedValue(search.trim());
  const [page, setPage] = useServerPagination(q);
  const query = useTransportMarket(companyId, q, page);
  useTripError(query.error);
  const rows = query.data?.content ?? [], totalPages = query.data?.totalPages ?? 0, activePage = page;
  const columns: TableColumn<TransportMarketTrip>[] = [
    { key: 'trip', title: 'Chuyến', className: 'min-w-36', render: (t) => <span className="wrap-anywhere">{t.tripCode ?? t.tripId}</span> },
    { key: 'pickup', title: 'Tỉnh lấy hàng', render: (t) => t.pickupProvince ?? 'Chưa có thông tin' },
    { key: 'destinations', title: 'Tỉnh giao hàng', render: (t) => t.destinationProvinces.join(', ') || 'Chưa có thông tin' },
    { key: 'stops', title: 'Điểm giao', render: (t) => t.stopCount },
    { key: 'weight', title: 'Tổng tải', render: (t) => formatQuantity(t.transportWeightKg, 'kg') },
    { key: 'distance', title: 'Quãng đường ước tính', className: 'whitespace-nowrap', render: (t) => formatMarketDistance(t.estimatedDistanceKm) },
    { key: 'deadline', title: 'Hạn báo giá', render: (t) => formatDateTime(t.bidDeadline) },
    { key: 'actions', title: 'Thao tác', render: (t) => <IconButton label={"Xem & Chào giá"} variant={'neutral'} disabled={Date.parse(t.bidDeadline) <= Date.now()} onClick={() => setSelected(t)}><HandCoins aria-hidden="true" /></IconButton> },
  ];
  return <section className="mb-6 overflow-hidden rounded-md border border-outline-variant bg-white">
    <header className="space-y-4 p-5"><h2 className="text-lg font-semibold">Chuyến mở thầu</h2><Input label="Tìm nơi lấy, nơi giao hoặc mã chuyến" type="search" maxLength={100} value={search} onChange={(e) => { setSearch(e.target.value); }} />
      <p className="text-sm text-on-surface-variant">Thông tin khách nhận và giá hàng được giữ kín trên sàn mở.</p></header>
    <Table caption="Chuyến công khai nhận báo giá" columns={columns} dataSource={rows} rowKey={(t) => t.tripId} loading={query.isPending}
      error={query.isError ? 'Chưa tải được chuyến mở thầu.' : undefined} onRetry={parseApiError(query.error).status === 403 ? undefined : () => void query.refetch()} emptyText="Chưa có chuyến phù hợp." />
    <footer className="p-5"><Pagination page={activePage} totalPages={totalPages} onPageChange={setPage} /></footer>
    {selected && <TransportBidForm scope={{ kind: 'ops', companyId }} trip={selected} onClose={() => setSelected(null)} />}
  </section>;
}
