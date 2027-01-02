import { useEffect, useMemo, useRef, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { divIcon, latLngBounds, type LatLngTuple } from 'leaflet';
import { MapContainer, Marker, Polyline, Popup, TileLayer, useMap } from 'react-leaflet';
import { parseApiError } from '@core/api/problem';
import { Button, LoadingSpinner } from '@shared/components';
import { formatDateTime } from '@shared/utils/format';
import { positionKey, useTripPosition } from '../api/positions.api';
import { useTripTracking } from '../api/useTripTracking';
import { useTripError } from '../api/trips.api';
import { routePoint, useRoadRoute } from '../api/routing.api';
import type { LocationSnapshot, TripScope, TripView } from '../types';

const layers = [import.meta.env.VITE_OSM_TILE_URL?.trim(), import.meta.env.VITE_OSM_TILE_BACKUP_URL?.trim()].filter((v): v is string => !!v);
const truck = divIcon({ className: 'transition-transform duration-500 ease-linear motion-reduce:transition-none', html: '<span class="grid size-9 place-items-center rounded-full border-2 border-white bg-primary text-xl shadow">🚚</span>', iconSize: [36, 36], iconAnchor: [18, 18] });

const stopStatusMeta: Record<string, { label: string; badgeClass: string }> = {
  COMPLETED: { label: 'Đã giao xong', badgeClass: 'bg-emerald-600 text-white' },
  ARRIVED: { label: 'Đã báo đến', badgeClass: 'bg-sky-600 text-white' },
  CANCELLED: { label: 'Đã hủy', badgeClass: 'bg-neutral-400 text-white' },
  PENDING: { label: 'Chờ giao', badgeClass: 'bg-primary text-on-primary' },
};

function StopMarker({ position, location, sequence, status }: { position: LatLngTuple; location: LocationSnapshot; sequence?: number; status?: string }) {
  const isPickup = sequence == null;
  const label = isPickup ? 'L' : String(sequence).padStart(2, '0');
  const title = isPickup ? 'Điểm lấy hàng' : 'Điểm giao ' + label;
  const meta = !isPickup ? (stopStatusMeta[status ?? 'PENDING'] ?? stopStatusMeta.PENDING) : null;
  const markerClass = isPickup ? 'bg-neutral-800 text-white' : meta!.badgeClass;
  const marker = useMemo(() => {
    const node = document.createElement('span'); node.textContent = label;
    node.className = 'grid size-8 place-items-center rounded-full border-2 border-white text-sm font-bold shadow ' + markerClass;
    return divIcon({ className: '', html: node, iconSize: [32, 32], iconAnchor: [16, 16] });
  }, [label, markerClass]);
  return <Marker position={position} icon={marker} title={title}><Popup><strong>{title} • {location.name}</strong>{meta && <p className="text-xs font-medium">{meta.label}</p>}<p>{location.address}</p></Popup></Marker>;
}
function Viewport({ points, roadCoordinates }: { points: LatLngTuple[]; roadCoordinates?: LatLngTuple[] }) {
  const map = useMap(), signature = JSON.stringify(points), roadSignature = JSON.stringify(roadCoordinates ?? []), initialized = useRef(false), roadFitted = useRef(false);
  useEffect(() => {
    const resize = new ResizeObserver(() => map.invalidateSize({ pan: false })); resize.observe(map.getContainer());
    return () => resize.disconnect();
  }, [map]);
  useEffect(() => {
    const visible = JSON.parse(signature) as LatLngTuple[], road = JSON.parse(roadSignature) as LatLngTuple[];
    if (road.length && !roadFitted.current) { map.fitBounds(latLngBounds([...road, ...visible]), { padding: [30, 30], maxZoom: 13, animate: false }); roadFitted.current = true; initialized.current = true; }
    else if (!initialized.current && visible.length) { map.fitBounds(latLngBounds(visible), { padding: [30, 30], maxZoom: 13, animate: false }); initialized.current = true; }
  }, [map, signature, roadSignature]);
  return null;
}
export default function TripMap({ scope, trip }: { scope: TripScope; trip: TripView }) {
  const client = useQueryClient();
  const visibleStops = [...trip.stops].filter((s) => scope.kind !== 'workspace' || s.workspaceId === scope.workspaceId).sort((a, b) => a.sequenceNumber - b.sequenceNumber);
  const ended = scope.kind === 'workspace' && !visibleStops.some((s) => !['COMPLETED', 'CANCELLED'].includes(s.status));
  const tracking = useTripTracking(scope, trip.id, !ended && !['COMPLETED', 'CANCELLED'].includes(trip.status));
  const stopped = ended || tracking.ended;
  const canLoadPosition = ['IN_TRANSIT', 'COMPLETED'].includes(trip.status) && !stopped;
  const query = useTripPosition(scope, trip.id, canLoadPosition), status = parseApiError(query.error).status;
  useEffect(() => { if (status === 403) { tracking.stopTracking(); client.removeQueries({ queryKey: positionKey(scope, trip.id) }); } }, [status, tracking.stopTracking, client, scope.companyId, scope.kind, scope.kind === 'workspace' ? scope.workspaceId : '', trip.id]);
  useTripError(status === 404 ? null : query.error);
  const position = canLoadPosition && !query.isError ? query.data : undefined;
  const [layer, setLayer] = useState(0), [failed, setFailed] = useState(false), loaded = useRef(false);
  const pickup = routePoint(trip.pickupSnapshot), stops = visibleStops.flatMap((s) => { const p = routePoint(s.destinationSnapshot); return p ? [{ ...s, point: p }] : []; });
  // Only visible stop coordinates belong to this scope; GPS never changes the routing key.
  const waypoints: LatLngTuple[] = [...(pickup ? [pickup] : []), ...stops.map((s) => s.point)];
  const complete = !!pickup && stops.length === visibleStops.length;
  const routing = useRoadRoute(waypoints, complete), road = complete && !routing.isError ? routing.data : undefined;
  const points: LatLngTuple[] = [...(pickup ? [pickup] : []), ...stops.map((s) => s.point), ...(position ? [[position.latitude, position.longitude] as LatLngTuple] : [])];
  return <section className="min-w-0 space-y-4 rounded-md border border-outline-variant bg-white p-5">
    <header className="flex flex-wrap items-center justify-between gap-3"><h2 className="text-lg font-semibold">Vị trí và hành trình</h2><Button variant="secondary" disabled={!canLoadPosition || query.isFetching} onClick={() => void query.refetch()}>Tải lại vị trí</Button></header>
    {!stopped && trip.status === 'IN_TRANSIT' && <p role="status" className="text-sm text-on-surface-variant">{tracking.connected ? 'Đang theo dõi trực tiếp' : 'Mất kết nối trực tiếp. Đang chờ kết nối lại; bạn có thể tải lại vị trí.'}</p>}
    {stopped || status === 403 ? <p role="status" className="text-sm text-on-surface-variant">Chặng giao đã hoàn tất hoặc bạn không còn quyền theo dõi vị trí.</p> : !canLoadPosition ? <p role="status" className="text-sm text-on-surface-variant">Vị trí xe sẽ được cập nhật khi chuyến khởi hành.</p> : query.isPending ? <LoadingSpinner label="Đang tải GPS..." /> : status === 404 ? <p role="status" className="text-sm text-on-surface-variant">Chuyến chưa có vị trí GPS.</p> : query.isError ? <p className="text-sm text-on-surface-variant">Chưa tải được vị trí xe.</p> : null}
    {position && <p className="text-sm">GPS • {formatDateTime(position.occurredAt)} • Sai số {Math.round(position.accuracyMeters)} m</p>}
    {routing.isFetching && !road && <p role="status" className="text-xs text-on-surface-variant">Đang tính tuyến đường bộ...</p>}
    {!routing.isFetching && !road && <p className="text-xs text-on-surface-variant">Chưa có tuyến đường bộ cho các điểm giao đang hiển thị.</p>}
    {layers.length ? <MapContainer center={points[0] ?? [16, 106]} zoom={5} zoomAnimation={false} scrollWheelZoom attributionControl={false} className="isolate h-80 w-full rounded-md border border-outline-variant lg:h-[540px]">
      <TileLayer key={layer} url={layers[layer]} maxNativeZoom={layer === 0 ? 18 : 19} maxZoom={20} eventHandlers={{ loading: () => { loaded.current = false; }, tileload: () => { loaded.current = true; setFailed(false); }, load: () => { if (!loaded.current) { if (layer + 1 < layers.length) setLayer(layer + 1); else setFailed(true); } } }} />
      <Viewport points={points} roadCoordinates={road?.coordinates} />
      {road && <Polyline positions={road.coordinates} pathOptions={{ color: '#2563eb', opacity: 0.65, weight: 4 }} />}
      {pickup && <StopMarker position={pickup} location={trip.pickupSnapshot} />}
      {stops.map((s) => <StopMarker key={s.id} position={s.point} location={s.destinationSnapshot} sequence={s.sequenceNumber} status={s.status} />)}
      {position && <Marker position={[position.latitude, position.longitude]} icon={truck} title="Vị trí xe mới nhất"><Popup>Vị trí xe • {formatDateTime(position.occurredAt)}</Popup></Marker>}
    </MapContainer> : <p className="text-sm text-on-surface-variant">Chưa cấu hình máy chủ bản đồ.</p>}
    <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-xs text-on-surface-variant" aria-label="Chú giải điểm trên bản đồ">
      <span className="inline-flex items-center gap-1.5"><span aria-hidden="true" className="grid size-5 place-items-center rounded-full bg-neutral-800 text-[10px] font-bold text-white">L</span>Điểm lấy hàng</span>
      <span className="inline-flex items-center gap-1.5"><span aria-hidden="true" className="size-3 rounded-full bg-primary" />Chờ giao</span>
      <span className="inline-flex items-center gap-1.5"><span aria-hidden="true" className="size-3 rounded-full bg-sky-600" />Đã báo đến</span>
      <span className="inline-flex items-center gap-1.5"><span aria-hidden="true" className="size-3 rounded-full bg-emerald-600" />Đã giao xong</span>
    </div>
    {failed && <p role="status" className="text-sm text-on-surface-variant">Chưa tải được nền bản đồ. <button className="text-link underline" onClick={() => { setFailed(false); setLayer(0); }}>Thử tải lại bản đồ</button></p>}
    <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer" className="text-xs text-on-surface-variant hover:underline">© OpenStreetMap contributors</a>
  </section>;
}
