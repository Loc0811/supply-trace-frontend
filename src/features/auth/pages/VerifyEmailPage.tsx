import { useEffect, useRef, useState } from 'react';
import { CheckCircle2, MailCheck } from 'lucide-react';
import { useQueryClient } from '@tanstack/react-query';
import { Link, useLocation } from 'react-router-dom';
import { apiClient } from '@core/api/client';
import { getSessionVersion } from '@core/api/tokens';
import { parseApiError } from '@core/api/problem';
import { useAuthStore } from '@core/auth/auth.store';
import type { ActorContext } from '@core/auth/auth.types';
import { authDestination } from '@core/auth/auth.navigation';
import { AUTH_ME_QUERY_KEY } from '@core/auth/useBootstrapAuth';
import { useUiStore } from '@core/ui/ui.store';
import { Button, LoadingSpinner } from '@shared/components';
import { formatDateTime } from '@shared/utils/format';
import { accountTokenError, accountTokensApi } from '../api/accountTokens.api';
import { useAccountLinkToken, useAccountTokenAction } from '../api/useAccountTokenAction';
import { useAccountTokenPreview } from '../api/useAccountTokenPreview';
import { accountTokenSchema, loginSchema } from '../auth.schema';
import { AuthLayout } from '../components/AuthLayout';
import { VerificationResend } from '../components/VerificationResend';

export function VerifyEmailPage({ request = false }: { request?: boolean }) {
  const actor = useAuthStore((s) => s.actor), location = useLocation();
  const [confirmed, setConfirmed] = useState(false);
  const token = useAccountLinkToken(), validLink = accountTokenSchema.safeParse(token).success;
  const stateEmail = loginSchema.shape.email.safeParse(location.state?.email);
  let savedEmail: unknown;
  try { savedEmail = sessionStorage.getItem('verify-email:pending'); } catch { /* Storage is optional. */ }
  const storedEmail = loginSchema.shape.email.safeParse(savedEmail);
  const pendingEmail = stateEmail.success ? stateEmail.data : storedEmail.success ? storedEmail.data : '';
  const pending = !request && !token.trim() && !!pendingEmail;
  useEffect(() => { setConfirmed(false); }, [token]);
  return <AuthLayout variant="account" title={pending ? 'Chờ xác minh email' : 'Xác minh email'}
    description={request ? 'Xác minh địa chỉ email liên kết với tài khoản của bạn.' : confirmed ? 'Bạn có thể đăng nhập để tiếp tục sử dụng Supply Trace.' : validLink ? 'Xác nhận địa chỉ email của bạn từ liên kết đã nhận.' : pending ? 'Kiểm tra hộp thư để hoàn tất xác minh tài khoản.' : 'Mở liên kết xác minh từ email đã nhận.'}
    footer={request ? <Link to={actor ? authDestination(actor) : '/login'}>Quay lại ứng dụng</Link> : <Link to="/login">{confirmed ? 'Đăng nhập' : 'Quay lại đăng nhập'}</Link>}>
    {request ? <RequestVerification key={actor?.user.id} /> : validLink ? <ConfirmVerification key={token} token={token} onConfirmed={() => setConfirmed(true)} />
      : pending ? <PendingVerification email={pendingEmail} reason={location.state?.reason} />
      : <p role="status" className="mt-8 text-sm leading-6">Liên kết xác minh không hợp lệ hoặc thiếu mã. Hãy mở lại liên kết trong email của bạn.</p>}
  </AuthLayout>;
}

function PendingVerification({ email, reason }: { email: string; reason?: string }) {
  return <section className="mt-8 space-y-5 text-sm leading-6">
    <MailCheck size={32} className="text-link" aria-hidden="true" />
    <p role="status">{reason === 'registered'
      ? 'Tài khoản đã được tạo. Chúng tôi đã gửi liên kết xác minh tới hộp thư của bạn — vui lòng xác minh email trước khi đăng nhập.'
      : 'Tài khoản chưa được xác minh email. Vui lòng kiểm tra hộp thư (kể cả thư rác) và mở liên kết xác minh trước khi đăng nhập.'}</p>
    <p className="font-semibold wrap-anywhere">{email}</p>
    <p className="text-on-surface-variant">Nếu không thấy email trong Hộp thư đến, vui lòng kiểm tra thêm các thư mục khác như <strong>Thư rác (Spam)</strong> hoặc <strong>Quảng cáo</strong>.</p>
    <VerificationResend key={email} email={email} />
  </section>;
}

function RequestVerification() {
  const actor = useAuthStore((s) => s.actor);
  if (!actor) return <LoadingSpinner label="Đang tải thông tin tài khoản..." />;
  return <section className="mt-8 space-y-5 text-sm leading-6">
    <p className="font-semibold wrap-anywhere">{actor.user.email}</p>
    {actor.user.emailVerifiedAt ? <div role="status" className="space-y-3">
      <CheckCircle2 size={32} className="text-emerald-700" aria-hidden="true" />
      <p>Email đã được xác minh vào {formatDateTime(actor.user.emailVerifiedAt)}.</p>
    </div> : <>
      <p className="text-on-surface-variant">Vui lòng mở liên kết trong email để xác minh địa chỉ email này. Liên kết có hiệu lực trong 24 giờ và chỉ dùng một lần.</p>
      <p className="text-on-surface-variant">Nếu không thấy email trong Hộp thư đến, vui lòng kiểm tra thêm các thư mục khác như <strong>Thư rác (Spam)</strong> hoặc <strong>Quảng cáo</strong>.</p>
      <VerificationResend email={actor.user.email} />
    </>}
  </section>;
}

function ConfirmVerification({ token, onConfirmed }: { token: string; onConfirmed: () => void }) {
  const run = useAccountTokenAction(), client = useQueryClient();
  const preview = useAccountTokenPreview('verification', token);
  const authenticated = useAuthStore((s) => s.isAuthenticated);
  const [confirmed, setConfirmed] = useState(false), [syncing, setSyncing] = useState(false), [profileError, setProfileError] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const mounted = useRef(false);
  useEffect(() => { mounted.current = true; return () => { mounted.current = false; }; }, []);

  async function refreshProfile() {
    const session = getSessionVersion(), before = useAuthStore.getState();
    if (!before.isAuthenticated) return;
    const current = () => session === getSessionVersion() && useAuthStore.getState().isAuthenticated;
    setSyncing(true); setProfileError(false);
    try {
      await client.cancelQueries({ queryKey: AUTH_ME_QUERY_KEY });
      await client.invalidateQueries({ queryKey: AUTH_ME_QUERY_KEY, refetchType: 'none' });
      if (!current()) return;
      const actor = await client.fetchQuery({
        queryKey: AUTH_ME_QUERY_KEY, staleTime: 0, retry: false,
        queryFn: async ({ signal }) => {
          const { data } = await apiClient.get<ActorContext>('/auth/me', { signal });
          if (signal.aborted || !current()) throw new Error('Phiên làm việc đã thay đổi.');
          return data;
        },
      });
      if (current()) useAuthStore.getState().setActor(actor);
    } catch {
      if (mounted.current && current()) {
        setProfileError(true);
        useUiStore.getState().toastError('Email đã được xác minh nhưng chưa tải được thông tin tài khoản. Vui lòng thử tải lại.');
      }
    } finally { if (mounted.current) setSyncing(false); }
  }

  if (confirmed) return <section role="status" className="mt-8 space-y-5 text-sm leading-6">
    <CheckCircle2 size={32} className="text-emerald-700" aria-hidden="true" /><p>Địa chỉ email <strong className="font-semibold wrap-anywhere">{preview.email}</strong> đã được xác minh.</p>
    {syncing && <p className="text-on-surface-variant">Đang cập nhật thông tin tài khoản…</p>}
    {profileError && authenticated && <><p className="text-on-surface-variant">Bạn có thể tải lại thông tin để cập nhật trạng thái trong ứng dụng.</p><Button variant="secondary" loading={syncing} onClick={() => void refreshProfile()}>Tải lại thông tin</Button></>}
    {authenticated && <Link to="/account/verify-email" className="block font-semibold text-link hover:underline">Xem trạng thái email của tài khoản hiện tại</Link>}
  </section>;
  if (preview.status === 'invalid') return <p role="status" className="mt-8 text-sm leading-6">Liên kết xác minh không hợp lệ, đã hết hạn hoặc đã được sử dụng.</p>;
  if (preview.status === 'loading') return <LoadingSpinner label="Đang kiểm tra liên kết xác minh..." />;
  if (preview.status === 'error') return <div className="mt-8 space-y-4"><p role="status" className="text-sm text-on-surface-variant">Chưa tải được địa chỉ email cần xác minh.</p><Button variant="secondary" onClick={preview.retry}>Thử lại</Button></div>;
  return <div className="mt-8"><div className="mb-6 space-y-2 text-sm"><p className="text-on-surface-variant">Địa chỉ email cần xác minh:</p><p className="text-base font-bold wrap-anywhere">{preview.email}</p></div>
    <Button variant="auth" loading={confirming} loadingText="Đang xác minh…" onClick={async () => {
    setConfirming(true);
    try {
      if (!await run((signal) => accountTokensApi.confirmVerification(token.trim(), signal))) return;
      try { sessionStorage.removeItem('verify-email:pending'); } catch { /* Confirmation still succeeds when storage is unavailable. */ }
      setConfirmed(true); onConfirmed(); await refreshProfile();
    } catch (error) {
      if (parseApiError(error).status === 422) { preview.invalidate(); return; }
      useUiStore.getState().toastError(accountTokenError(error, 'Liên kết xác minh không hợp lệ, đã hết hạn hoặc đã được sử dụng. Vui lòng yêu cầu liên kết mới.'));
    } finally { setConfirming(false); }
  }}>Xác nhận email</Button></div>;
}
