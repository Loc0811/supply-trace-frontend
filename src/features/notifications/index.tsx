import { FeaturePlaceholder } from '@shared/components/FeaturePlaceholder';

export function NotificationsPage() {
  return (
    <FeaturePlaceholder
      title="Hộp Thông báo"
      description="Danh sách thông báo theo thời gian thực (STOMP /user/queue/notifications + REST resync khi reconnect), lọc chưa đọc và đánh dấu đã đọc."
      sprint="FE Sprint 5"
      featurePath="src/features/notifications/"
      endpoints={[
        'GET /api/v1/notifications?unreadOnly=false',
        'POST /api/v1/notifications/{id}/read',
        'POST /api/v1/notifications/read-all',
      ]}
    />
  );
}
