import { useCallback, useEffect, useRef, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { getSessionVersion } from '@core/api/tokens';
import { stompManager } from '@core/realtime/stompClient';
import { positionKey, validPosition } from './positions.api';
import { tripKey } from './trips.api';
import type { TripPosition, TripScope } from '../types';

export function useTripTracking(scope: TripScope, id: string, enabled: boolean) {
  const client = useQueryClient(), [ended, setEnded] = useState(false), [connected, setConnected] = useState(false);
  const stop = useRef<() => void>(() => {});
  const stopTracking = useCallback(() => { stop.current(); setEnded(true); setConnected(false); }, []);
  const workspaceId = scope.kind === 'workspace' ? scope.workspaceId : '';
  useEffect(() => {
    if (!enabled || ended) return;
    const currentScope: TripScope = workspaceId ? { kind: 'workspace', companyId: scope.companyId, workspaceId } : { kind: 'ops', companyId: scope.companyId };
    const session = getSessionVersion(), detail = [...tripKey(currentScope), 'detail', id], posKey = positionKey(currentScope, id);
    let active = true, timer: ReturnType<typeof setTimeout> | undefined;
    const seen = new Set<string>(), alive = () => active && session === getSessionVersion();
    const resync = () => {
      if (!alive()) return;
      void client.invalidateQueries({ queryKey: detail, exact: true });
      void client.invalidateQueries({ queryKey: [...detail, 'events'] });
      void client.invalidateQueries({ queryKey: posKey });
    };
    const unsubscribe = stompManager.subscribe<unknown>(`/topic/trips/${id}/${workspaceId ? 'workspace/' + workspaceId : 'ops'}`, (raw) => {
      if (!alive() || !raw || typeof raw !== 'object') return;
      const message = raw as { type?: string; tripId?: string; data?: Record<string, unknown> };
      if (message.tripId !== id || !message.type || !message.data || typeof message.data !== 'object') return;
      if (workspaceId && message.data.workspaceId && message.data.workspaceId !== workspaceId) return;
      if (message.type === 'STOP_TRACKING_ENDED' && workspaceId) {
        stopTracking();
        void client.cancelQueries({ queryKey: posKey }).then(() => { if (session === getSessionVersion()) client.removeQueries({ queryKey: posKey }); });
        void client.invalidateQueries({ queryKey: detail, exact: true });
        void client.invalidateQueries({ queryKey: [...detail, 'events'] });
        return;
      }
      if (message.type === 'TRIP_LOCATION_UPDATED') {
        const next = message.data;
        if (!validPosition(next) || next.tripId !== id) return;
        void client.cancelQueries({ queryKey: posKey }).then(() => {
          if (!alive()) return;
          client.setQueryData<TripPosition>(posKey, (old) => !old || Date.parse(next.occurredAt) > Date.parse(old.occurredAt) || Date.parse(next.occurredAt) === Date.parse(old.occurredAt) && next.sampleId !== old.sampleId ? next : old);
        });
      } else if (['TRIP_STARTED', 'TRIP_PROVINCE_ENTERED', 'TRIP_STOP_ARRIVED', 'TRIP_STOP_COMPLETED', 'TRIP_COMPLETED', 'GOODS_RECEIVED', 'TRANSPORT_AWARDED', 'TRANSPORT_AWARD_REVOKED'].includes(message.type)) {
        const identity = message.data.receiptId ?? message.data.sampleId ?? message.data.stopId;
        if (typeof identity === 'string') {
          const key = message.type + ':' + identity;
          if (seen.has(key)) return;
          seen.add(key); if (seen.size > 500) seen.delete(seen.values().next().value!);
        }
        if (!timer) timer = setTimeout(() => { timer = undefined; resync(); }, 150);
      }
    });
    const reconnect = stompManager.onReconnect(resync), connection = stompManager.onConnectionChange((v) => { if (alive()) setConnected(v); });
    const cleanup = () => { active = false; if (timer) clearTimeout(timer); unsubscribe(); reconnect(); connection(); };
    stop.current = cleanup;
    return cleanup;
  }, [client, scope.companyId, workspaceId, id, enabled, ended, stopTracking]);
  return { ended, connected: enabled && !ended && connected, stopTracking };
}
