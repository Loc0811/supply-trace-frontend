import { useQuery } from '@tanstack/react-query';
import { apiClient } from '@core/api/client';
import { tripKey, tripPath } from './trips.api';
import type { TripScope, TripPosition } from '../types';

export const positionKey = (scope: TripScope, id: string) => [...tripKey(scope), 'detail', id, 'latest-position'] as const;
export function validPosition(p: unknown): p is TripPosition {
  if (!p || typeof p !== 'object') return false;
  const v = p as TripPosition;
  return [v.latitude, v.longitude, v.accuracyMeters].every((n) => typeof n === 'number' && Number.isFinite(n)) && Math.abs(v.latitude) <= 90 && Math.abs(v.longitude) <= 180 && v.accuracyMeters >= 0 && Number.isFinite(Date.parse(v.occurredAt));
}
export function useTripPosition(scope: TripScope, id: string, enabled = true) {
  return useQuery({ queryKey: positionKey(scope, id), enabled: !!id && enabled, retry: false,
    structuralSharing: (old, next) => validPosition(old) && validPosition(next) && Date.parse(old.occurredAt) > Date.parse(next.occurredAt) ? old : next,
    queryFn: async ({ signal }) => {
      const { data } = await apiClient.get<TripPosition>(`${tripPath(scope)}/${id}/latest-position`, { signal });
      if (!validPosition(data) || data.tripId !== id) throw new Error('Dữ liệu GPS chưa hợp lệ.');
      return data;
    },
  });
}
