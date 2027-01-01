import { useEffect } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { getSessionVersion } from '@core/api/tokens';
import { useAuthStore } from '@core/auth/auth.store';
import { useUiStore } from '@core/ui/ui.store';
import { stompManager } from './stompClient';

export interface NotificationPushMessage {
  type: 'NOTIFICATION_CREATED';
  notification?: {
    id: string;
    sourceEventId?: string;
    type?: string;
    title: string;
    body: string;
    targetType?: string;
    targetId?: string;
    createdAt?: string;
    readAt?: string | null;
  };
}

export const NOTIFICATIONS_QUERY_KEY = ['notifications'] as const;
const seenNotifications = new Set<string>();
let seenSession = -1, seenUser = '';

/**
 * Maintains the authenticated STOMP connection, listens to /user/queue/notifications,
 * and triggers REST resync after network reconnects.
 */
export function useRealtimeSync(): void {
  const isAuthenticated = useAuthStore((s) => s.isAuthenticated);
  const userId = useAuthStore((s) => s.actor?.user.id);
  const queryClient = useQueryClient();

  useEffect(() => {
    if (!isAuthenticated || !userId) {
      stompManager.disconnect();
      return;
    }

    const session = getSessionVersion(), toastIds = new Set<string>();
    if (seenSession !== session || seenUser !== userId) {
      seenNotifications.clear(); seenSession = session; seenUser = userId;
    }
    const current = () => session === getSessionVersion() && useAuthStore.getState().isAuthenticated && useAuthStore.getState().actor?.user.id === userId;
    const resync = () => {
      if (current()) void queryClient.invalidateQueries({ queryKey: [...NOTIFICATIONS_QUERY_KEY, userId] });
    };

    const unsubscribe = stompManager.subscribe<NotificationPushMessage>(
      '/user/queue/notifications',
      (payload) => {
        const item = payload?.notification;
        if (!current() || payload?.type !== 'NOTIFICATION_CREATED' || !item || typeof item.id !== 'string' || !item.id) return;
        const key = typeof item.sourceEventId === 'string' && item.sourceEventId ? item.sourceEventId : item.id;
        if (seenNotifications.has(key)) return;
        seenNotifications.add(key);
        if (seenNotifications.size > 500) seenNotifications.delete(seenNotifications.values().next().value!);
        resync();
        if (typeof item.title === 'string' && item.title.trim()) {
          const ui = useUiStore.getState(), before = new Set(ui.toasts.map((toast) => toast.id));
          ui.toastInfo(item.title, typeof item.body === 'string' ? item.body : undefined);
          useUiStore.getState().toasts.forEach((toast) => { if (!before.has(toast.id)) toastIds.add(toast.id); });
        }
      },
    );

    const offReconnect = stompManager.onReconnect(resync);
    stompManager.connect();

    return () => {
      unsubscribe();
      offReconnect();
      stompManager.disconnect();
      toastIds.forEach((id) => useUiStore.getState().removeToast(id));
    };
  }, [isAuthenticated, userId, queryClient]);
}
