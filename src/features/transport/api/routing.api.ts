import { useQuery } from '@tanstack/react-query';
import type { LatLngTuple } from 'leaflet';

export interface RoadRoute {
  coordinates: LatLngTuple[];
  distanceKm: number;
  durationMinutes: number;
  legs: { distanceKm: number; durationMinutes: number }[];
}

const routeUrl = import.meta.env.VITE_OSRM_ROUTE_URL?.trim();
const nonNegative = (n: unknown): n is number => typeof n === 'number' && Number.isFinite(n) && n >= 0;
const record = (value: unknown): value is Record<string, unknown> => !!value && typeof value === 'object' && !Array.isArray(value);

export function routePoint(location?: { latitude?: number | null; longitude?: number | null } | null): LatLngTuple | null {
  const lat = location?.latitude, lng = location?.longitude;
  return typeof lat === 'number' && typeof lng === 'number' && Number.isFinite(lat) && Number.isFinite(lng) && Math.abs(lat) <= 90 && Math.abs(lng) <= 180 ? [lat, lng] : null;
}

export function useRoadRoute(waypoints: LatLngTuple[], enabled = true) {
  const coordinates = waypoints.map(([lat, lng]) => lng + ',' + lat).join(';');
  return useQuery({
    queryKey: ['transport', 'road-route', routeUrl, coordinates],
    enabled: enabled && !!routeUrl && waypoints.length >= 2 && waypoints.length <= 25 && waypoints.every(([lat, lng]) => !!routePoint({ latitude: lat, longitude: lng })),
    retry: false, staleTime: 10 * 60_000, gcTime: 10 * 60_000,
    queryFn: async ({ signal }): Promise<RoadRoute> => {
      if (!routeUrl) throw new Error('Chưa cấu hình dịch vụ chỉ đường bộ.');
      const url = new URL(routeUrl);
      if (!['http:', 'https:'].includes(url.protocol)) throw new Error('Cấu hình chỉ đường bộ chưa hợp lệ.');
      url.pathname = url.pathname.replace(/\/$/, '') + '/' + coordinates;
      url.searchParams.set('overview', 'full'); url.searchParams.set('geometries', 'geojson'); url.searchParams.set('steps', 'false');
      const response = await fetch(url, { credentials: 'omit', referrerPolicy: 'no-referrer', signal: AbortSignal.any([signal, AbortSignal.timeout(5000)]) });
      if (!response.ok) throw new Error('Chưa tải được chỉ đường bộ.');
      const data: unknown = await response.json();
      const route = record(data) && data.code === 'Ok' && Array.isArray(data.routes) ? data.routes[0] : null;
      if (!record(route) || !nonNegative(route.distance) || !nonNegative(route.duration) || !record(route.geometry) || route.geometry.type !== 'LineString'
        || !Array.isArray(route.geometry.coordinates) || route.geometry.coordinates.length < 2 || !Array.isArray(route.legs) || route.legs.length !== waypoints.length - 1) throw new Error('Tuyến đường bộ trả về chưa hợp lệ.');
      const path: LatLngTuple[] = route.geometry.coordinates.map((p: unknown) => {
        if (!Array.isArray(p) || p.length !== 2) throw new Error('Tọa độ tuyến đường bộ chưa hợp lệ.');
        const point = routePoint({ latitude: p[1], longitude: p[0] });
        if (!point) throw new Error('Tọa độ tuyến đường bộ chưa hợp lệ.');
        return point;
      });
      const metrics = (distance: number, duration: number) => ({ distanceKm: Math.round(distance / 100) / 10, durationMinutes: Math.max(1, Math.round(duration / 60)) });
      const legs = route.legs.map((leg: unknown) => {
        if (!record(leg) || !nonNegative(leg.distance) || !nonNegative(leg.duration)) throw new Error('Thông tin chặng đường chưa hợp lệ.');
        return metrics(leg.distance, leg.duration);
      });
      return { coordinates: path, ...metrics(route.distance, route.duration), legs };
    },
  });
}

export function formatDuration(minutes: number) {
  const total = Number.isFinite(minutes) ? Math.max(1, Math.round(minutes)) : 1;
  const hours = Math.floor(total / 60), remainder = total % 60;
  return hours ? hours + ' giờ' + (remainder ? ' ' + remainder + ' phút' : '') : total + ' phút';
}

export function buildGoogleMapsUrl(waypoints: LatLngTuple[]) {
  if (waypoints.length < 2 || !waypoints.every(([lat, lng]) => !!routePoint({ latitude: lat, longitude: lng }))) return '';
  const coordinates = waypoints.map(([lat, lng]) => lat + ',' + lng);
  const url = new URL('https://www.google.com/maps/dir/');
  url.searchParams.set('api', '1'); url.searchParams.set('origin', coordinates[0]); url.searchParams.set('destination', coordinates[coordinates.length - 1]);
  url.searchParams.set('travelmode', 'driving');
  if (coordinates.length > 2) url.searchParams.set('waypoints', coordinates.slice(1, -1).join('|'));
  return url.toString();
}
