import { useAuthStore } from '@core/auth/auth.store';
import { NotificationList } from '../components/NotificationList';

export function NotificationsPage() {
  const userId = useAuthStore((s) => s.actor?.user.id ?? '');
  return <div className="mx-auto max-w-4xl">
    <section aria-label="Hộp thông báo" className="overflow-hidden rounded-md border border-outline-variant bg-white">
      {userId && <NotificationList key={userId} userId={userId} />}
    </section>
  </div>;
}
