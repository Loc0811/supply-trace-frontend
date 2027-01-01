import { useEffect } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import type { z } from 'zod';
import { Link, useNavigate } from 'react-router-dom';
import { AUTH_LOGOUT_EVENT } from '@core/api/tokens';
import { parseApiError } from '@core/api/problem';
import { useAuthStore } from '@core/auth/auth.store';
import { authDestination } from '@core/auth/auth.navigation';
import { useUiStore } from '@core/ui/ui.store';
import { Button, Input } from '@shared/components';
import { accountTokenError, accountTokensApi } from '../api/accountTokens.api';
import { useAccountTokenAction } from '../api/useAccountTokenAction';
import { changePasswordSchema } from '../auth.schema';
import { AuthLayout } from '../components/AuthLayout';

export function ChangePasswordPage() {
  const actor = useAuthStore((s) => s.actor), navigate = useNavigate(), run = useAccountTokenAction();
  const { register, handleSubmit, reset, setError, setFocus, formState: { errors, isSubmitting } } = useForm<z.infer<typeof changePasswordSchema>>({
    resolver: zodResolver(changePasswordSchema), defaultValues: { currentPassword: '', newPassword: '', confirmPassword: '' }, mode: 'onTouched',
  });
  useEffect(() => {
    if (isSubmitting) return;
    const first = (['currentPassword', 'newPassword', 'confirmPassword'] as const).find((field) => errors[field]?.type === 'server');
    if (first) setFocus(first);
  }, [errors, isSubmitting, setFocus]);
  return <AuthLayout variant="account" title="Đổi mật khẩu" description="Sau khi đổi mật khẩu, bạn cần đăng nhập lại trên các thiết bị."
    footer={<Link to={actor ? authDestination(actor) : '/login'}>Quay lại ứng dụng</Link>}>
    <form className="mt-8" noValidate aria-busy={isSubmitting} onSubmit={handleSubmit(async (values) => {
      try {
        if (!await run((signal) => accountTokensApi.changePassword(values.currentPassword, values.newPassword, signal))) return;
        reset();
        const notice = 'Đã đổi mật khẩu. Vui lòng đăng nhập lại bằng mật khẩu mới.';
        window.dispatchEvent(new CustomEvent(AUTH_LOGOUT_EVENT, { detail: { notice } }));
        navigate('/login', { replace: true, state: { notice } });
      } catch (error) {
        const problem = parseApiError(error);
        if (problem.status === 400 && (problem.fieldErrors.currentPassword || problem.fieldErrors.newPassword)) {
          if (problem.fieldErrors.currentPassword) setError('currentPassword', { type: 'server', message: 'Vui lòng kiểm tra lại mật khẩu hiện tại.' });
          if (problem.fieldErrors.newPassword) setError('newPassword', { type: 'server', message: 'Mật khẩu mới phải dài 12–72 ký tự và không quá 72 byte UTF-8.' });
        } else if (problem.status === 422 && /current password is incorrect/i.test(problem.detail)) {
          setError('currentPassword', { type: 'server', message: 'Mật khẩu hiện tại chưa đúng.' });
        } else if (problem.status === 422 && /must differ from the current password/i.test(problem.detail)) {
          setError('newPassword', { type: 'server', message: 'Mật khẩu mới phải khác mật khẩu hiện tại.' });
        } else if (problem.status === 422 && /password must/i.test(problem.detail)) {
          setError('newPassword', { type: 'server', message: 'Mật khẩu mới phải dài 12–72 ký tự và không quá 72 byte UTF-8.' });
        } else useUiStore.getState().toastError(accountTokenError(error));
      }
    })}>
      <fieldset disabled={isSubmitting} className="space-y-5">
        <Input {...register('currentPassword')} label="Mật khẩu hiện tại" type="password" required maxLength={72} autoComplete="current-password" error={errors.currentPassword?.message} />
        <Input {...register('newPassword')} label="Mật khẩu mới" type="password" required maxLength={72} autoComplete="new-password" error={errors.newPassword?.message} hint="Dài 12–72 ký tự, tối đa 72 byte UTF-8." />
        <Input {...register('confirmPassword')} label="Nhập lại mật khẩu mới" type="password" required maxLength={72} autoComplete="new-password" error={errors.confirmPassword?.message} />
        <Button variant="auth" type="submit" loading={isSubmitting} loadingText="Đang đổi mật khẩu…">Đổi mật khẩu</Button>
      </fieldset>
    </form>
  </AuthLayout>;
}
