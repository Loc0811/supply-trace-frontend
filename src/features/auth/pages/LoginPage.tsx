import { Button } from '@shared/components/Button';
import { Link } from 'react-router-dom';
import { AuthLayout } from '../components/AuthLayout';
import { AuthField } from '../components/AuthField';

export function LoginPage() {
  return (
    <AuthLayout title="Đăng nhập" description="Chào mừng bạn trở lại Supply Trace."
      footer={<>Chưa có tài khoản? <Link to="/register">Tạo tài khoản</Link></>}>
      <form className="mt-8 flex flex-col gap-6 md:mt-[50px] md:gap-8" onSubmit={(event) => event.preventDefault()}>
        <AuthField id="login-email" name="email" label="Email" type="email" autoComplete="username"
          autoCapitalize="none" spellCheck={false} maxLength={254} placeholder="minhanh@example.com" />
        <AuthField id="login-password" name="password" label="Mật khẩu" type="password" autoComplete="current-password"
          maxLength={72} placeholder="Nhập mật khẩu của bạn" />
        <Button variant="auth" className="mt-1 md:mt-5" type="submit" disabled>Đăng nhập</Button>
      </form>
    </AuthLayout>
  );
}
