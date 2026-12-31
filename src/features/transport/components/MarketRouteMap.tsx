import { useEffect, useMemo, useRef, useState } from 'react';
import { divIcon, latLngBounds, type LatLngTuple } from 'leaflet';
import { MapContainer, Marker, Polyline, Popup, TileLayer, useMap } from 'react-leaflet';
import { formatQuantity } from '@shared/utils/format';
import { routePoint } from '../api/routing.api';
import type { MarketLocation, MarketStop } from '../types';

const layers = [import.meta.env.VITE_OSM_TILE_URL?.trim(), import.meta.env.VITE_OSM_TILE_BACKUP_URL?.trim()].filter((url): url is string => !!url);

function icon(label: string, pickup = false) {
  const node = document.createElement('span');
  node.className = 'grid size-8 place-items-center rounded-full border-2 border-white text-sm font-bold shadow ' + (pickup ? 'bg-emerald-600 text-white' : 'bg-primary text-on-primary');
  node.textContent = label;
  return divIcon({ className: '', html: node, iconSize: [32, 32], iconAnchor: [16, 16] });
}
function RouteMarker({ location, position, sequence, weight }: { location: MarketLocation; position: LatLngTuple; sequence?: number; weight?: number | null }) {
  const label = sequence == null ? 'L' : String(sequence).padStart(2, '0');
  const marker = useMemo(() => icon(label, sequence == null), [label, sequence]);
  const title = sequence == null ? 'Điểm lấy hàng' : 'Điểm giao ' + label;
  return <Marker position={position} icon={marker} title={title}><Popup>
    <strong>{title}</strong><p>{location.address}</p><p>{location.province}</p>
    {sequence != null && <p>{formatQuantity(weight, 'kg')}</p>}
  </Popup></Marker>;
}
function Viewport({ points, roadCoordinates }: { points: LatLngTuple[]; roadCoordinates?: LatLngTuple[] }) {
  const map = useMap(), initialized = useRef(false), roadFitted = useRef(false), signature = JSON.stringify(points), roadSignature = JSON.stringify(roadCoordinates ?? []);
  useEffect(() => {
    const resize = new ResizeObserver(() => map.invalidateSize({ pan: false })); resize.observe(map.getContainer());
    return () => resize.disconnect();
  }, [map]);
  useEffect(() => {
    const road = JSON.parse(roadSignature) as LatLngTuple[], visible = JSON.parse(signature) as LatLngTuple[];
    if (road.length && !roadFitted.current) { map.fitBounds(latLngBounds([...road, ...visible]), { padding: [32, 32], maxZoom: 13, animate: false }); roadFitted.current = true; initialized.current = true; }
    else if (!initialized.current && visible.length) { map.fitBounds(latLngBounds(visible), { padding: [32, 32], maxZoom: 13, animate: false }); initialized.current = true; }
  }, [map, signature, roadSignature]);
  return null;
}

export default function MarketRouteMap({ pickup, stops, roadCoordinates, isRouting = false }: { pickup?: MarketLocation | null; stops: MarketStop[]; roadCoordinates?: LatLngTuple[]; isRouting?: boolean }) {
  const [layer, setLayer] = useState(0), [failed, setFailed] = useState(false), [retry, setRetry] = useState(0), loaded = useRef(false);
  const ordered = [...stops].sort((a, b) => a.sequenceNumber - b.sequenceNumber), pickupPoint = routePoint(pickup);
  const route = [pickupPoint, ...ordered.map(routePoint)], points = route.filter((p): p is LatLngTuple => p !== null);
  const hasRoad = !!roadCoordinates && roadCoordinates.length >= 2;
  const segments: LatLngTuple[][] = []; let segment: LatLngTuple[] = [];
  for (const p of route) {
    if (p) segment.push(p);
    else { if (segment.length > 1) segments.push(segment); segment = []; }
  }
  if (segment.length > 1) segments.push(segment);
  if (!points.length) return <p role="status" className="rounded-md border border-outline-variant bg-surface p-5 text-sm text-on-surface-variant">Chưa có tọa độ để hiển thị bản đồ lộ trình.</p>;
  if (!layers.length) return <p role="status" className="text-sm text-on-surface-variant">Chưa cấu hình máy chủ bản đồ.</p>;
  return <div role="region" aria-label="Bản đồ lộ trình lấy và giao hàng" aria-busy={isRouting} className="space-y-3">
    <MapContainer center={points[0]} zoom={5} zoomControl scrollWheelZoom zoomAnimation={false} attributionControl={false}
      className="isolate h-80 w-full rounded-md border border-outline-variant lg:h-[440px]">
      <TileLayer key={layer + ':' + retry} url={layers[layer]} maxZoom={20} maxNativeZoom={layer === 0 ? 18 : 19}
        eventHandlers={{ loading: () => { loaded.current = false; }, tileload: () => { loaded.current = true; setFailed(false); }, load: () => {
          if (!loaded.current) { if (layer + 1 < layers.length) setLayer(layer + 1); else setFailed(true); }
        } }} />
      <Viewport points={points} roadCoordinates={hasRoad ? roadCoordinates : undefined} />
      {hasRoad ? <>
        <Polyline positions={roadCoordinates} pathOptions={{ color: '#1e3a8a', opacity: 0.35, weight: 7 }} />
        <Polyline positions={roadCoordinates} pathOptions={{ color: '#2563eb', opacity: 1, weight: 4 }} />
      </> : !!segments.length && <Polyline positions={segments} pathOptions={{ color: 'var(--color-link)', opacity: 0.5, weight: 3, dashArray: '8 8' }} />}
      {pickup && pickupPoint && <RouteMarker location={pickup} position={pickupPoint} />}
      {ordered.map((stop, index) => { const p = routePoint(stop); return p && <RouteMarker key={stop.sequenceNumber + ':' + index} location={stop} position={p} sequence={stop.sequenceNumber} weight={stop.transportWeightKg} />; })}
    </MapContainer>
    <div className="flex flex-wrap gap-4 text-xs text-on-surface-variant"><span className="inline-flex items-center gap-2"><span className="grid size-5 place-items-center rounded-full bg-emerald-600 font-semibold text-white">L</span>Điểm lấy</span><span className="inline-flex items-center gap-2"><span className="grid size-5 place-items-center rounded-full bg-primary font-semibold text-on-primary">01</span>Điểm giao theo thứ tự</span></div>
    {!hasRoad && !isRouting && <p role="status" className="text-xs text-on-surface-variant">Chưa tải được chỉ đường bộ — đang hiển thị đường nối thẳng ước tính.</p>}
    {points.length < route.length && <p role="status" className="text-xs text-on-surface-variant">Một số điểm chưa có tọa độ hợp lệ; bản đồ chỉ hiển thị các điểm đã xác định.</p>}
    {failed && <p role="status" className="text-sm text-on-surface-variant">Chưa tải được nền bản đồ. <button type="button" className="text-link underline" onClick={() => { setFailed(false); setLayer(0); setRetry((n) => n + 1); }}>Thử tải lại bản đồ</button></p>}
    <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer" className="text-xs text-on-surface-variant hover:underline">© OpenStreetMap contributors</a>
  </div>;
}
