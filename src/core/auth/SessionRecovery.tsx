import { Button } from '@shared/components/Button';
import { useEffect } from 'react';
import { useUiStore } from '@core/ui/ui.store';
import { useLogout } from './useLogout';

export function SessionRecovery({ retry, isRetrying }: { retry: () => void; isRetrying: boolean }) {
  const { logout, isPending } = useLogout();
  useEffect(() => {
    if (!isRetrying) useUiStore.getState().toastError('Không thể tải thông tin tài khoản. Phiên đăng nhập vẫn được giữ lại; hãy kiểm tra kết nối và thử lại.');
  }, [isRetrying]);
  return <main className="grid min-h-svh place-items-center bg-surface p-4">
    <section className="w-full max-w-md rounded-xl border border-outline-variant bg-surface-container-low p-6" aria-labelledby="recovery-title">
      <h1 id="recovery-title" className="text-xl font-bold">Chưa thể tải phiên làm việc</h1>
      <p className="my-4 text-sm text-on-surface-variant">Bạn có thể thử lại hoặc đăng xuất để dùng tài khoản khác.</p>
      <div className="flex flex-wrap gap-3">
        <Button loading={isRetrying} onClick={retry}>Thử lại</Button>
        <Button variant="secondary" disabled={isPending} onClick={() => void logout()}>Đăng xuất</Button>
      </div>
    </section>
  </main>;
}
