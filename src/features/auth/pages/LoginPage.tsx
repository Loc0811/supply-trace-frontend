import { Button } from '@shared/components/Button';
import { useEffect } from 'react';
import { useAuthStore } from '@core/auth/auth.store';
import { Link, useLocation } from 'react-router-dom';
import { AuthLayout } from '../components/AuthLayout';
import { Input } from '@shared/components/Input';
import { useLogin } from '../api/useLogin';

export function LoginPage() {
  const location = useLocation();
  useEffect(() => {
    if (location.state?.notice === useAuthStore.getState().loginNotice) useAuthStore.setState({ loginNotice: null });
  }, [location.state?.notice]);
  const { form, onSubmit, errorRef } = useLogin();
  const { register, formState: { errors, isSubmitting } } = form;

  return (
    <AuthLayout title="Đăng nhập" description="Chào mừng bạn trở lại Supply Trace."
      footer={<>Chưa có tài khoản? <Link to="/register">Tạo tài khoản</Link></>}>
      <form className="mt-8 md:mt-[50px]" onSubmit={onSubmit} noValidate aria-busy={isSubmitting}>
        {typeof location.state?.notice === 'string' && <p role="status" className="mb-5 rounded-md bg-primary-container p-3 text-sm">{location.state.notice}</p>}
        {errors.root?.server && (
          <p ref={errorRef} role="alert" tabIndex={-1}
            className="mb-6 rounded-md border border-red-200 bg-red-50 px-3.5 py-3 text-sm leading-5 text-red-700 focus-visible:outline-2 focus-visible:outline-offset-2">
            {errors.root.server.message}
          </p>
        )}
        <fieldset disabled={isSubmitting} className="m-0 flex min-w-0 flex-col gap-6 border-0 p-0 md:gap-8" aria-label="Thông tin đăng nhập">
          <Input {...register('email')} id="login-email" label="Email" type="email" autoComplete="username"
            autoCapitalize="none" spellCheck={false} maxLength={254} placeholder="minhanh@example.com"
            required error={errors.email?.message} />
          <Input {...register('password')} id="login-password" label="Mật khẩu" type="password" autoComplete="current-password"
            maxLength={72} placeholder="Nhập mật khẩu của bạn" required error={errors.password?.message} />
          <Link to="/forgot-password" className="-mt-3 self-end text-sm font-semibold text-link hover:underline">Quên mật khẩu?</Link>
          <Button variant="auth" className="mt-1 md:mt-5" type="submit" loading={isSubmitting} loadingText="Đang đăng nhập…">Đăng nhập</Button>
        </fieldset>
      </form>
    </AuthLayout>
  );
}
