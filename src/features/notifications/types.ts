export interface NotificationView {
  id: string;
  sourceEventId: string;
  type: string;
  title: string;
  body: string;
  targetType: string | null;
  targetId: string | null;
  createdAt: string;
  readAt: string | null;
}
