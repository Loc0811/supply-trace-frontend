import { useInfiniteQuery, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { apiClient } from '@core/api/client';
import { parseApiError } from '@core/api/problem';
import { getSessionVersion } from '@core/api/tokens';
import { useAuthStore } from '@core/auth/auth.store';
import { NOTIFICATIONS_QUERY_KEY } from '@core/realtime/useRealtimeSync';
import { useUiStore } from '@core/ui/ui.store';
import type { PageResponse } from '@shared/types/common';
import type { NotificationFeed, NotificationView } from '../types';

export const notificationKeys = {
  user: (userId: string) => [...NOTIFICATIONS_QUERY_KEY, userId] as const,
  list: (userId: string, unreadOnly: boolean, page: number, size: number) =>
    [...notificationKeys.user(userId), 'list', unreadOnly, page, size] as const,
  feed: (userId: string, unreadOnly: boolean, size: number) =>
    [...notificationKeys.user(userId), 'feed', unreadOnly, size] as const,
};

export function notificationError(error: unknown): string {
  const { status } = parseApiError(error);
  return status === 403 ? 'Bạn không có quyền truy cập thông báo này.'
    : status === 404 ? 'Thông báo không còn tồn tại hoặc không thuộc tài khoản của bạn.'
    : status === 429 ? 'Bạn thao tác quá nhanh. Vui lòng thử lại sau.'
    : status === 0 ? 'Không thể kết nối. Vui lòng kiểm tra mạng và thử lại.'
    : 'Không thể cập nhật hoặc tải thông báo. Vui lòng thử lại.';
}

export function useNotifications(userId: string, unreadOnly: boolean, page: number, size = 20) {
  const authenticated = useAuthStore((s) => s.isAuthenticated && s.actor?.user.id === userId);
  return useQuery({
    queryKey: notificationKeys.list(userId, unreadOnly, page, size),
    queryFn: async ({ signal }) => (await apiClient.get<PageResponse<NotificationView>>('/notifications', {
      params: { unreadOnly, page, size }, signal,
    })).data,
    enabled: !!userId && authenticated,
    retry: false,
  });
}

export function useUnreadNotifications(userId: string) {
  return useNotifications(userId, true, 0, 1);
}

export function useInfiniteNotifications(userId: string, unreadOnly: boolean, size = 20) {
  const authenticated = useAuthStore((s) => s.isAuthenticated && s.actor?.user.id === userId);
  return useInfiniteQuery({
    queryKey: [...notificationKeys.feed(userId, unreadOnly, size), 'cursor'],
    initialPageParam: null as string | null,
    queryFn: async ({ pageParam, signal }) => (await apiClient.get<NotificationFeed>('/notifications/feed', { params: { unreadOnly, cursor: pageParam ?? undefined, limit: size }, signal })).data,
    getNextPageParam: (lastPage) => lastPage.hasMore ? lastPage.nextCursor ?? undefined : undefined,
    enabled: !!userId && authenticated, retry: false,
  });
}

export function useReadNotification(userId: string) {
  const client = useQueryClient();
  return useMutation({
    mutationKey: notificationKeys.user(userId),
    onMutate: () => getSessionVersion(),
    mutationFn: async (id: string | null) => {
      if (!userId || useAuthStore.getState().actor?.user.id !== userId) throw new Error('Phiên làm việc đã thay đổi.');
      return id === null ? apiClient.post<void>('/notifications/read-all')
        : apiClient.post<NotificationView>(`/notifications/${encodeURIComponent(id)}/read`);
    },
    onSuccess: async (_, __, session) => {
      if (session !== getSessionVersion() || useAuthStore.getState().actor?.user.id !== userId) return;
      await client.invalidateQueries({ queryKey: notificationKeys.user(userId) });
    },
    onError: (error, _, session) => {
      if (session === getSessionVersion() && useAuthStore.getState().actor?.user.id === userId) {
        useUiStore.getState().toastError(notificationError(error));
      }
    },
  });
}
