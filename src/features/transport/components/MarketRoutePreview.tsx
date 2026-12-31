import { lazy, Suspense } from 'react';
import type { LatLngTuple } from 'leaflet';
import { ExternalLink } from 'lucide-react';
import { LoadingSpinner } from '@shared/components';
import { formatQuantity } from '@shared/utils/format';
import { buildGoogleMapsUrl, formatDuration, routePoint, useRoadRoute } from '../api/routing.api';
import type { MarketRoute } from '../types';

const MarketRouteMap = lazy(() => import('./MarketRouteMap'));
const roadKm = (value: number) => value.toLocaleString('vi-VN', { minimumFractionDigits: 1, maximumFractionDigits: 1 }) + ' km';

export function formatMarketDistance(distance?: number | null) {
  return typeof distance === 'number' && Number.isFinite(distance) && distance >= 0 ? '~' + formatQuantity(distance, 'km') : 'Chưa có ước tính';
}

export function MarketRouteSummary({ route }: { route: MarketRoute }) {
  const stops = [...(route.stops ?? [])].sort((a, b) => a.sequenceNumber - b.sequenceNumber);
  const destinations = stops.length ? stops.map((s) => s.province ?? 'Chưa xác định') : route.destinationProvinces ?? [];
  const provinces = [route.pickup?.province ?? route.pickupProvince ?? 'Chưa xác định', ...destinations];
  const count = route.stopCount ?? route.stops?.length;
  return <div className="min-w-56 max-w-80 space-y-1 text-sm">
    <p className="wrap-anywhere">{provinces.filter((province, index) => index === 0 || province !== provinces[index - 1]).join(' → ')}</p>
    <p className="text-on-surface-variant">{count == null ? 'Chưa có số điểm giao' : count + ' điểm giao'} • {formatQuantity(route.transportWeightKg, 'kg')} • {formatMarketDistance(route.estimatedDistanceKm)}</p>
  </div>;
}

export function MarketRoutePreview({ route }: { route: MarketRoute }) {
  const stops = [...(route.stops ?? [])].sort((a, b) => a.sequenceNumber - b.sequenceNumber);
  const count = route.stopCount ?? route.stops?.length;
  const points = [routePoint(route.pickup), ...stops.map(routePoint)];
  const waypoints = points.filter((p): p is LatLngTuple => p !== null), complete = waypoints.length === points.length;
  const routing = useRoadRoute(waypoints, complete), road = complete && !routing.isError ? routing.data : undefined;
  const isRouting = routing.isFetching && !road, mapsUrl = buildGoogleMapsUrl(waypoints);
  const showLegs = !!road && complete && points.length === road.legs.length + 1;
  const distance = road ? roadKm(road.distanceKm) + ' (Đường bộ)' : isRouting ? 'Đang tính tuyến đường bộ...'
    : formatMarketDistance(route.estimatedDistanceKm) + (route.estimatedDistanceKm == null ? '' : ' (Ước tính đường thẳng)');
  return <section className="min-w-0 space-y-5" aria-label="Lộ trình vận chuyển">
    <header className="flex flex-wrap items-center justify-between gap-3">
      <h3 className="text-lg font-semibold">Lộ trình vận chuyển</h3>
      {mapsUrl && <a href={mapsUrl} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-10 items-center gap-2 rounded-md border border-outline-variant px-3 py-2 text-sm font-semibold text-link hover:bg-surface"><ExternalLink size={16} aria-hidden="true" />Mở Google Maps</a>}
    </header>
    <dl aria-live="polite" className="grid grid-cols-1 gap-4 rounded-md bg-surface p-4 sm:grid-cols-2 lg:grid-cols-4">
      {[['Quãng đường', distance], ['Thời gian chạy dự kiến', road ? '~' + formatDuration(road.durationMinutes) : 'Chưa có ước tính'],
        ['Tổng tải', formatQuantity(route.transportWeightKg, 'kg')], ['Số điểm giao', count == null ? 'Chưa có thông tin' : String(count)]].map(([label, value]) => <div key={label}>
        <dt className="text-sm text-on-surface-variant">{label}</dt><dd className="mt-1 font-semibold">{value}</dd>
      </div>)}
    </dl>
    <div className="grid min-w-0 items-start gap-5 lg:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)]">
      <div className="min-w-0"><Suspense fallback={<LoadingSpinner label="Đang tải bản đồ lộ trình..." />}><MarketRouteMap pickup={route.pickup} stops={stops} roadCoordinates={road?.coordinates} isRouting={isRouting} /></Suspense></div>
      <div className="min-w-0">
        <h4 className="mb-3 font-semibold">Các điểm trên lộ trình</h4>
        <ol>
          <li className="relative flex gap-3 pb-4">
            {!!stops.length && <span aria-hidden="true" className="absolute top-8 bottom-0 left-4 border-l border-outline-variant" />}
            <span className="z-1 grid size-8 shrink-0 place-items-center rounded-full bg-emerald-600 text-sm font-semibold text-white">L</span>
            <div className="min-w-0 space-y-1 pt-1 text-sm"><h5 className="font-semibold">Điểm lấy hàng</h5>
              <p className="wrap-anywhere">{route.pickup?.address ?? 'Chưa có địa chỉ điểm lấy.'}</p>
              <p className="text-on-surface-variant">{route.pickup?.province ?? route.pickupProvince ?? 'Chưa xác định tỉnh/thành'}</p>
            </div>
          </li>
          {stops.map((stop, index) => <li key={stop.sequenceNumber + ':' + index} className="relative pb-4">
            {index < stops.length - 1 && <span aria-hidden="true" className="absolute top-0 bottom-0 left-4 border-l border-outline-variant" />}
            {showLegs && <p className="mb-3 ml-11 text-xs text-on-surface-variant">↓ {roadKm(road.legs[index].distanceKm)} • ~{formatDuration(road.legs[index].durationMinutes)}</p>}
            <div className="relative flex gap-3">
              <span className="grid size-8 shrink-0 place-items-center rounded-full bg-primary text-sm font-semibold text-on-primary">{String(stop.sequenceNumber).padStart(2, '0')}</span>
              <div className="min-w-0 space-y-1 pt-1 text-sm"><h5 className="font-semibold">Điểm giao {String(stop.sequenceNumber).padStart(2, '0')}</h5>
                <p className="wrap-anywhere">{stop.address ?? 'Chưa có địa chỉ điểm giao.'}</p>
                <p className="text-on-surface-variant">{stop.province ?? 'Chưa xác định tỉnh/thành'}</p><p className="font-semibold">{formatQuantity(stop.transportWeightKg, 'kg')}</p>
              </div>
            </div>
          </li>)}
        </ol>
        {!stops.length && <p className="text-sm text-on-surface-variant">Chưa có thông tin chi tiết các điểm giao.</p>}
      </div>
    </div>
    <p className="rounded-md bg-primary-container p-3 text-sm">Tên khách hàng, tên kho, sản phẩm và giá hàng được giữ kín cho đến khi trúng thầu.</p>
  </section>;
}
