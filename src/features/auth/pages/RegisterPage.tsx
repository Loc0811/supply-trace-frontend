import { Button } from '@shared/components/Button';
import { Link } from 'react-router-dom';
import { AuthLayout } from '../components/AuthLayout';
import { Input } from '@shared/components/Input';
import { useRegister } from '../api/useRegister';

export function RegisterPage() {
  const { form, onSubmit, errorRef } = useRegister();
  const { register, formState: { errors, isSubmitting } } = form;
  return (
    <AuthLayout title="Tạo tài khoản" description="Dùng email công việc để bắt đầu." variant="register"
      footer={<>Đã có tài khoản? <Link to="/login">Đăng nhập</Link></>}>
      <form className="mt-8 md:mt-[50px]" onSubmit={onSubmit} noValidate aria-busy={isSubmitting}>
        {errors.root?.server && <p ref={errorRef} role="alert" tabIndex={-1} className="mb-6 rounded-md border border-red-200 bg-red-50 px-3.5 py-3 text-sm leading-5 text-red-700 focus-visible:outline-2 focus-visible:outline-offset-2">{errors.root.server.message}</p>}
        <fieldset disabled={isSubmitting} className="m-0 flex min-w-0 flex-col gap-6 border-0 p-0 md:gap-8" aria-label="Thông tin đăng ký">
          <Input {...register('fullName')} required error={errors.fullName?.message} id="register-name" label="Họ và tên" autoComplete="name"
            maxLength={200} placeholder="Nguyễn Minh Anh" />
          <Input {...register('email')} required error={errors.email?.message} id="register-email" label="Email" type="email" autoComplete="email"
            autoCapitalize="none" spellCheck={false} maxLength={254} placeholder="minhanh@example.com" />
          <Input {...register('password')} required error={errors.password?.message} id="register-password" label="Mật khẩu" type="password" autoComplete="new-password"
            maxLength={72} placeholder="Tạo mật khẩu của bạn" hint="Mật khẩu dài từ 12 đến 72 ký tự." />
          <Button variant="auth" className="mt-1 md:mt-2.5" type="submit" loading={isSubmitting} loadingText="Đang tạo tài khoản…">Tạo tài khoản</Button>
        </fieldset>
      </form>
    </AuthLayout>
  );
}
