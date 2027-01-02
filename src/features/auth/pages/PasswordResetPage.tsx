import { useEffect, useState } from 'react';
import { MailCheck } from 'lucide-react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import type { z } from 'zod';
import { Link, useNavigate } from 'react-router-dom';
import { parseApiError } from '@core/api/problem';
import { AUTH_LOGOUT_EVENT } from '@core/api/tokens';
import { useUiStore } from '@core/ui/ui.store';
import { Button, Input, LoadingSpinner } from '@shared/components';
import { accountTokenError, accountTokensApi } from '../api/accountTokens.api';
import { useAccountLinkToken, useAccountTokenAction } from '../api/useAccountTokenAction';
import { useAccountTokenPreview } from '../api/useAccountTokenPreview';
import { emailCooldownKey, useEmailCooldown } from '../api/useEmailCooldown';
import { accountTokenSchema, passwordResetConfirmSchema, passwordResetRequestSchema } from '../auth.schema';
import { AuthLayout } from '../components/AuthLayout';

export function PasswordResetPage({ confirm = false }: { confirm?: boolean }) {
  return <AuthLayout variant="account" title={confirm ? 'Đặt lại mật khẩu' : 'Quên mật khẩu'}
    description={confirm ? 'Tạo mật khẩu mới từ liên kết đặt lại mật khẩu trong email.' : 'Nhập email tài khoản để yêu cầu đặt lại mật khẩu.'}
    footer={<Link to="/login">Quay lại đăng nhập</Link>}>
    {confirm ? <ConfirmPasswordReset /> : <RequestPasswordReset />}
  </AuthLayout>;
}

function RequestPasswordReset() {
  const [sentEmail, setSentEmail] = useState(''), run = useAccountTokenAction();
  const { register, handleSubmit, watch, reset, setError, setFocus, formState: { errors, isSubmitting } } = useForm<z.infer<typeof passwordResetRequestSchema>>({
    resolver: zodResolver(passwordResetRequestSchema), defaultValues: { email: lastResetEmail() }, mode: 'onTouched',
  });
  const email = watch('email').trim().toLowerCase(), cooldown = useEmailCooldown(emailCooldownKey('password-reset', email));
  useEffect(() => { if (!isSubmitting && errors.email?.type === 'server') setFocus('email'); }, [errors.email, isSubmitting, setFocus]);
  return <form className="mt-8" noValidate aria-busy={isSubmitting} onSubmit={handleSubmit(async ({ email }) => {
    if (cooldown.remaining > 0) return;
    try {
      if (await run((signal) => accountTokensApi.requestPasswordReset(email, signal))) { cooldown.start(); rememberResetEmail(email); setSentEmail(email); }
    } catch (error) {
      const problem = parseApiError(error);
      if (problem.status === 429 && problem.retryAfterSeconds !== undefined) { cooldown.start(problem.retryAfterSeconds); rememberResetEmail(email); }
      if (problem.status === 400 && problem.fieldErrors.email) setError('email', { type: 'server', message: 'Vui lòng kiểm tra lại địa chỉ email.' });
      else useUiStore.getState().toastError(accountTokenError(error));
    }
  })}>
    {sentEmail && <section role="status" className="mb-5 space-y-3 text-sm leading-6">
      <MailCheck size={28} className="text-link" aria-hidden="true" />
      <p>Nếu email thuộc tài khoản đang hoạt động, yêu cầu đặt lại mật khẩu đã được ghi nhận.</p>
      <p className="font-semibold wrap-anywhere">{sentEmail}</p>
      <p className="text-on-surface-variant">Nếu không thấy email trong Hộp thư đến, vui lòng kiểm tra thêm các thư mục khác như <strong>Thư rác (Spam)</strong> hoặc <strong>Quảng cáo</strong>. Liên kết có hiệu lực trong 30 phút và chỉ dùng một lần.</p>
    </section>}
    <fieldset disabled={isSubmitting} className="space-y-6">
      {!sentEmail && <Input {...register('email')} label="Email" type="email" required maxLength={254} autoComplete="email" autoCapitalize="none" spellCheck={false} autoFocus
        placeholder="Nhập email tài khoản" error={errors.email?.message} />}
      <Button variant="auth" type="submit" disabled={cooldown.remaining > 0} loading={isSubmitting} loadingText="Đang gửi yêu cầu…">{cooldown.remaining > 0 ? `Gửi lại sau ${cooldown.label}` : sentEmail ? 'Gửi lại email đặt lại mật khẩu' : 'Yêu cầu đặt lại mật khẩu'}</Button>
      {sentEmail && <Button variant="secondary" className="w-full" onClick={() => { setSentEmail(''); reset({ email: '' }); rememberResetEmail(''); }}>Nhập email khác</Button>}
    </fieldset>
  </form>;
}

function lastResetEmail() {
  try { return sessionStorage.getItem('password-reset:email') ?? ''; } catch { return ''; }
}
function rememberResetEmail(email: string) {
  try { sessionStorage.setItem('password-reset:email', email); } catch { /* The form still works without recovery storage. */ }
}

function ConfirmPasswordReset() {
  const token = useAccountLinkToken(), run = useAccountTokenAction(), navigate = useNavigate();
  const preview = useAccountTokenPreview('password-reset', token);
  const { register, handleSubmit, reset, setError, setFocus, setValue, formState: { errors, isSubmitting } } = useForm<z.infer<typeof passwordResetConfirmSchema>>({
    resolver: zodResolver(passwordResetConfirmSchema), defaultValues: { token, newPassword: '', confirmPassword: '' }, mode: 'onTouched',
  });
  useEffect(() => { setValue('token', token); }, [token, setValue]);
  useEffect(() => {
    if (isSubmitting) return;
    const first = (['newPassword', 'confirmPassword'] as const).find((field) => errors[field]?.type === 'server');
    if (first) setFocus(first);
  }, [errors, isSubmitting, setFocus]);
  if (preview.status === 'invalid') return <section className="mt-8 space-y-5 text-sm leading-6">
    <p role="status">{accountTokenSchema.safeParse(token).success ? 'Liên kết đặt lại mật khẩu không hợp lệ, đã hết hạn hoặc đã được sử dụng.' : 'Liên kết đặt lại mật khẩu không hợp lệ hoặc đã hết hạn.'}</p>
    <Link to="/forgot-password" className="inline-flex min-h-11 items-center rounded-md bg-primary px-4 py-2.5 font-semibold text-on-primary hover:bg-primary-dark">Yêu cầu liên kết mới</Link>
  </section>;
  if (preview.status === 'loading') return <LoadingSpinner label="Đang kiểm tra liên kết đặt lại mật khẩu..." />;
  if (preview.status === 'error') return <div className="mt-8 space-y-4"><p role="status" className="text-sm text-on-surface-variant">Chưa tải được tài khoản cần đặt lại mật khẩu.</p><Button variant="secondary" onClick={preview.retry}>Thử lại</Button></div>;
  return <form className="mt-8" noValidate aria-busy={isSubmitting} onSubmit={handleSubmit(async (values) => {
    try {
      if (!await run((signal) => accountTokensApi.confirmPasswordReset(values.token, values.newPassword, signal))) return;
      reset(); window.dispatchEvent(new Event(AUTH_LOGOUT_EVENT));
      navigate('/login', { replace: true, state: { notice: 'Đã đặt lại mật khẩu. Vui lòng đăng nhập bằng mật khẩu mới.' } });
    } catch (error) {
      const problem = parseApiError(error);
      if (problem.status === 400 && (problem.fieldErrors.token || problem.fieldErrors.newPassword)) {
        if (problem.fieldErrors.token) { preview.invalidate(); useUiStore.getState().toastError('Liên kết đặt lại mật khẩu không hợp lệ. Vui lòng yêu cầu liên kết mới.'); }
        if (problem.fieldErrors.newPassword) setError('newPassword', { type: 'server', message: 'Mật khẩu phải dài 12–72 ký tự và không quá 72 byte UTF-8.' });
      } else if (problem.status === 422 && problem.detail.includes('Password must')) {
        setError('newPassword', { type: 'server', message: 'Mật khẩu phải dài 12–72 ký tự và không quá 72 byte UTF-8.' });
      } else {
        if (problem.status === 422 && /account token|expired|already used/i.test(problem.detail)) preview.invalidate();
        useUiStore.getState().toastError(accountTokenError(error, 'Liên kết đặt lại mật khẩu không hợp lệ, đã hết hạn hoặc đã được sử dụng. Vui lòng yêu cầu liên kết mới.'));
      }
    }
  })}>
    <div className="mb-5 space-y-2 text-sm"><p className="text-on-surface-variant">Tài khoản đang đặt lại mật khẩu:</p><p className="text-base font-bold wrap-anywhere">{preview.email}</p></div>
    <fieldset disabled={isSubmitting} className="space-y-5">
      <Input {...register('newPassword')} label="Mật khẩu mới" type="password" required maxLength={72} autoComplete="new-password" error={errors.newPassword?.message}
        hint="Dài 12–72 ký tự, tối đa 72 byte UTF-8; không tự bỏ khoảng trắng." />
      <Input {...register('confirmPassword')} label="Nhập lại mật khẩu mới" type="password" required maxLength={72} autoComplete="new-password" error={errors.confirmPassword?.message} />
      <Button variant="auth" type="submit" loading={isSubmitting} loadingText="Đang đặt lại mật khẩu…">Lưu mật khẩu mới</Button>
    </fieldset>
  </form>;
}
