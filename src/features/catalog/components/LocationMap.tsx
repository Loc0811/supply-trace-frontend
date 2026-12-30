import { useEffect, useRef, useState } from 'react';
import { divIcon, DomEvent, type LatLngTuple } from 'leaflet';
import { MapContainer, Marker, TileLayer, useMapEvents } from 'react-leaflet';
import { Check, Loader2, LocateFixed } from 'lucide-react';

interface MapProps {
  position?: LatLngTuple;
  onChange: (lat: number, lng: number) => void;
  onLocate: () => void;
  progress: 'position' | 'address' | null;
}

const layers = [
  import.meta.env.VITE_OSM_TILE_URL?.trim(),
  import.meta.env.VITE_OSM_TILE_BACKUP_URL?.trim(),
].filter((url): url is string => !!url);

const pin = divIcon({
  className: '',
  html: '<span class="grid size-9 -rotate-45 place-items-center rounded-full rounded-bl-none border-2 border-link bg-primary shadow-md"><span class="size-3 rounded-full bg-white"></span></span>',
  iconSize: [36, 36],
  iconAnchor: [18, 43],
});

function LocationPin({ position, onChange, onLocate, progress }: MapProps) {
  const locate = useRef<HTMLButtonElement>(null);
  const map = useMapEvents({
    click: ({ latlng }) => onChange(latlng.lat, latlng.wrap().lng),
  });
  const lat = position?.[0];
  const lng = position?.[1];
  const minZoom = progress === 'address' ? 16 : 15;
  useEffect(() => {
    if (lat != null && lng != null) map.setView([lat, lng], Math.max(map.getZoom(), minZoom), { animate: false });
  }, [map, lat, lng, minZoom]);
  useEffect(() => {
    DomEvent.disableClickPropagation(locate.current!);
    const observer = new ResizeObserver(() => map.invalidateSize());
    observer.observe(map.getContainer());
    return () => observer.disconnect();
  }, [map]);

  return <>
    <button type="button" ref={locate} onClick={onLocate} disabled={!!progress} aria-busy={!!progress}
      className="absolute top-3 left-3 z-[1000] flex min-h-10 items-center gap-2 rounded-md border border-outline-strong bg-white px-3 font-inter text-[13px] font-bold text-link hover:bg-surface">
      {progress ? <><Loader2 size={16} aria-hidden="true" className="animate-spin" />{progress === 'position' ? 'Đang định vị…' : 'Đang tìm địa chỉ…'}</>
        : <><LocateFixed size={16} aria-hidden="true" />Dùng vị trí hiện tại</>}
    </button>
    {position && <Marker position={position} icon={pin} draggable title="Vị trí địa điểm"
      eventHandlers={{ dragend: ({ target }) => { const point = target.getLatLng().wrap(); onChange(point.lat, point.lng); } }} />}
  </>;
}

export default function LocationMap({ position, ...actions }: MapProps) {
  const [layer, setLayer] = useState(0);
  const loaded = useRef(false);
  const [failed, setFailed] = useState(false);
  if (!layers.length) return <p role="status" className="text-sm text-on-surface-variant">
    Chưa cấu hình bản đồ. Bạn vẫn có thể nhập tọa độ thủ công.
  </p>;
  return <div className="min-w-0 space-y-4 text-[13px] text-on-surface-variant">
    <MapContainer center={position ?? [16, 106]} zoom={position ? 15 : 5} zoomControl={false} scrollWheelZoom attributionControl={false}
      className="isolate h-72 w-full rounded-md border border-outline-variant sm:h-[453px]">
      <TileLayer key={layer} url={layers[layer]} maxNativeZoom={layer === 0 ? 18 : 19} maxZoom={20}
        eventHandlers={{
          loading: () => { loaded.current = false; },
          tileload: () => { loaded.current = true; setFailed(false); },
          load: () => {
            if (loaded.current) return;
            if (layer + 1 < layers.length) setLayer(layer + 1);
            else setFailed(true);
          },
        }} />
      <LocationPin position={position} {...actions} />
    </MapContainer>
    <div className="flex flex-wrap items-center justify-between gap-2">
      {failed ? <p role="status">Không tải được bản đồ. Bạn vẫn có thể nhập tọa độ thủ công.{' '}
        <button type="button" className="font-semibold text-link underline" onClick={() => { setFailed(false); setLayer(0); }}>Tải lại bản đồ</button>
      </p> : <p>Chọn hoặc kéo ghim để đặt vị trí.</p>}
      <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer" className="text-xs hover:underline">© OpenStreetMap contributors</a>
    </div>
    {position && <p role="status" className="flex items-center gap-2 rounded-md bg-emerald-50 px-3 py-2 text-emerald-800">
      <Check size={16} aria-hidden="true" />Đã chọn vị trí · {position[0].toFixed(6)}, {position[1].toFixed(6)}
    </p>}
  </div>;
}
