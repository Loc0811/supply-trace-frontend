import { Button } from '@shared/components/Button';
import { Link } from 'react-router-dom';
import { AuthLayout } from '../components/AuthLayout';
import { AuthField } from '../components/AuthField';

export function RegisterPage() {
  return (
    <AuthLayout title="Tạo tài khoản" description="Dùng email công việc để bắt đầu." variant="register"
      footer={<>Đã có tài khoản? <Link to="/login">Đăng nhập</Link></>}>
      <form className="mt-8 flex flex-col gap-6 md:mt-[50px] md:gap-8" onSubmit={(event) => event.preventDefault()}>
        <AuthField id="register-name" name="fullName" label="Họ và tên" autoComplete="name"
          maxLength={200} placeholder="Nguyễn Minh Anh" />
        <AuthField id="register-email" name="email" label="Email" type="email" autoComplete="email"
          autoCapitalize="none" spellCheck={false} maxLength={254} placeholder="minhanh@example.com" />
        <AuthField id="register-password" name="password" label="Mật khẩu" type="password" autoComplete="new-password"
          maxLength={72} placeholder="Tạo mật khẩu của bạn" hint="Mật khẩu dài từ 12 đến 72 ký tự." />
        <Button variant="auth" className="mt-1 md:mt-2.5" type="submit" disabled title="Tạo tài khoản tạm thời chưa khả dụng.">Tạo tài khoản</Button>
      </form>
    </AuthLayout>
  );
}
