import { useEffect } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { useAuthStore } from '@core/auth/auth.store';
import { useUiStore } from '@core/ui/ui.store';
import { stompManager } from './stompClient';

export interface NotificationPushMessage {
  type: 'NOTIFICATION_CREATED';
  notification?: {
    id: string;
    type?: string;
    title: string;
    body: string;
    targetType?: string;
    targetId?: string;
  };
}

export const NOTIFICATIONS_QUERY_KEY = ['notifications'] as const;

/**
 * Maintains the authenticated STOMP connection, listens to /user/queue/notifications,
 * and triggers REST resync after network reconnects.
 */
export function useRealtimeSync(): void {
  const isAuthenticated = useAuthStore((s) => s.isAuthenticated);
  const queryClient = useQueryClient();
  const toastInfo = useUiStore((s) => s.toastInfo);

  useEffect(() => {
    if (!isAuthenticated) {
      stompManager.disconnect();
      return;
    }

    stompManager.connect();

    const unsubscribe = stompManager.subscribe<NotificationPushMessage>(
      '/user/queue/notifications',
      (payload) => {
        void queryClient.invalidateQueries({ queryKey: NOTIFICATIONS_QUERY_KEY });
        if (payload?.notification?.title) {
          toastInfo(payload.notification.title, payload.notification.body);
        }
      },
    );

    const offReconnect = stompManager.onReconnect(() => {
      // REST resync missed notifications & actor state after WS reconnect
      void queryClient.invalidateQueries({ queryKey: NOTIFICATIONS_QUERY_KEY });
    });

    return () => {
      unsubscribe();
      offReconnect();
    };
  }, [isAuthenticated, queryClient, toastInfo]);
}
