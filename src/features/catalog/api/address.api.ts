import { useQuery } from '@tanstack/react-query';

interface PhotonFeature {
  geometry: { coordinates: [number, number] };
  properties: Partial<Record<'name' | 'housenumber' | 'street' | 'district' | 'city' | 'county' | 'state' | 'country', string>>;
}

export interface AddressSuggestion {
  label: string;
  latitude: number;
  longitude: number;
}

const searchUrl = import.meta.env.VITE_PHOTON_SEARCH_URL?.trim();

async function photon(url: URL, signal: AbortSignal): Promise<PhotonFeature[]> {
  url.searchParams.set('lang', 'default');
  // Public geocoding must never receive the app's bearer token or cookies.
  const response = await fetch(url, {
    credentials: 'omit', referrerPolicy: 'no-referrer',
    signal: AbortSignal.any([signal, AbortSignal.timeout(8000)]),
  });
  if (!response.ok) throw new Error('Không tải được gợi ý địa chỉ.');
  const { features }: { features: PhotonFeature[] } = await response.json();
  return features;
}

function addressLabel(p: PhotonFeature['properties']) {
  const street = [p.housenumber, p.street].filter(Boolean).join(' ');
  const parts = [p.name, street, p.district, p.city, p.county, p.state, p.country];
  return [...new Set(parts.filter(Boolean))].join(', ');
}

export async function reverseAddress(latitude: number, longitude: number, signal: AbortSignal) {
  if (!searchUrl) throw new Error('Chưa cấu hình dịch vụ tra cứu địa chỉ.');
  const url = new URL(searchUrl, window.location.origin);
  url.pathname = url.pathname.replace(/\/api\/?$/, '/reverse');
  url.searchParams.set('lat', latitude.toFixed(6));
  url.searchParams.set('lon', longitude.toFixed(6));
  url.searchParams.set('limit', '1');
  const [nearest] = await photon(url, signal);
  return nearest ? addressLabel(nearest.properties) : '';
}

async function searchAddresses(query: string, signal: AbortSignal) {
  if (!searchUrl) throw new Error('Chưa cấu hình dịch vụ tra cứu địa chỉ.');
  const url = new URL(searchUrl, window.location.origin);
  url.searchParams.set('q', query);
  url.searchParams.set('countrycode', 'vn');
  url.searchParams.set('limit', '10');
  const features = await photon(url, signal);
  const results = new Map<string, AddressSuggestion>();
  for (const { properties: p, geometry } of features) {
    const [longitude, latitude] = geometry.coordinates;
    if (!Number.isFinite(latitude) || !Number.isFinite(longitude) || Math.abs(latitude) > 90 || Math.abs(longitude) > 180) continue;
    const label = addressLabel(p);
    if (label && !results.has(label)) results.set(label, { label, latitude, longitude });
    if (results.size === 5) break;
  }
  return [...results.values()];
}

export function useAddressSuggestions(query: string) {
  return useQuery({
    queryKey: ['catalog', 'address-suggestions', query],
    queryFn: ({ signal }) => searchAddresses(query, signal),
    enabled: query.length >= 3, retry: false, staleTime: 60_000, gcTime: 60_000,
  });
}
