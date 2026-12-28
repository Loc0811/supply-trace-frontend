import { Button } from '@shared/components/Button';
import { useNavigate } from 'react-router-dom';
import { useAuthStore } from './auth.store';
import { dispatchAuthLogout } from '@core/api/tokens';

export function SessionRecovery({ retry, isRetrying }: { retry: () => void; isRetrying: boolean }) {
  const navigate = useNavigate();
  const logout = () => { useAuthStore.getState().clearSession(); dispatchAuthLogout(); navigate('/login', { replace: true }); };
  return <main className="grid min-h-svh place-items-center bg-surface p-4">
    <section className="w-full max-w-md rounded-xl border border-outline-variant bg-surface-container-low p-6" aria-labelledby="recovery-title">
      <h1 id="recovery-title" className="text-xl font-bold">Chưa thể tải phiên làm việc</h1>
      <p role="alert" className="my-4 text-sm text-on-surface-variant">Không thể tải thông tin tài khoản. Phiên đăng nhập vẫn được giữ lại; hãy kiểm tra kết nối và thử lại.</p>
      <div className="flex flex-wrap gap-3">
        <Button loading={isRetrying} onClick={retry}>Thử lại</Button>
        <Button variant="secondary" onClick={() => void logout()}>Đăng xuất</Button>
      </div>
    </section>
  </main>;
}
