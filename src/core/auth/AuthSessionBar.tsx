import { useAuthStore } from './auth.store';
import { useLogout } from './useLogout';
import { Button } from '@shared/components/Button';

export function AuthSessionBar() {
  const actor = useAuthStore((state) => state.actor);
  const { logout, isPending } = useLogout();
  return <div className="flex flex-wrap items-center justify-between gap-3 border-b border-outline-variant bg-surface-container-low p-4">
    <span className="min-w-0 truncate text-sm">{actor?.user.email ?? 'Phiên làm việc'}</span>
    <div className="flex flex-wrap gap-2">
      <Button variant="secondary" disabled={isPending} onClick={() => void logout()}>Đăng xuất</Button>
      <Button variant="secondary" disabled={isPending} onClick={() => void logout(true)}>Đăng xuất mọi thiết bị</Button>
    </div>
  </div>;
}
