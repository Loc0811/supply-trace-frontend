import { z } from 'zod';

export const loginSchema = z.object({
  email: z.string().trim().toLowerCase()
    .min(1, 'Vui lòng nhập email.')
    .max(254, 'Email không được quá 254 ký tự.')
    .email('Địa chỉ email chưa hợp lệ.'),
  password: z.string()
    .min(1, 'Vui lòng nhập mật khẩu.')
    .max(72, 'Mật khẩu không được quá 72 ký tự.')
    .refine((value) => value.trim().length > 0, 'Mật khẩu không được chỉ gồm khoảng trắng.')
    .refine((value) => new TextEncoder().encode(value).length <= 72,
      'Mật khẩu không được quá 72 byte UTF-8. Vui lòng giảm số ký tự có dấu hoặc emoji.'),
});

export const registerSchema = loginSchema.extend({
  fullName: z.string().trim().min(1, 'Vui lòng nhập họ và tên.').max(200, 'Họ tên không được quá 200 ký tự.'),
  password: loginSchema.shape.password.refine((value) => value.length >= 12, 'Mật khẩu phải có ít nhất 12 ký tự.'),
});

export const accountTokenSchema = z.string().trim().min(1, 'Vui lòng nhập mã xác nhận.').max(200, 'Mã xác nhận không hợp lệ.');
export const passwordResetRequestSchema = z.object({ email: loginSchema.shape.email });
export const changePasswordSchema = z.object({
  currentPassword: loginSchema.shape.password,
  newPassword: registerSchema.shape.password,
  confirmPassword: z.string().min(1, 'Vui lòng nhập lại mật khẩu mới.'),
}).refine((values) => values.newPassword === values.confirmPassword, {
  message: 'Mật khẩu nhập lại chưa khớp.', path: ['confirmPassword'],
}).refine((values) => values.newPassword !== values.currentPassword, {
  message: 'Mật khẩu mới phải khác mật khẩu hiện tại.', path: ['newPassword'],
});
export const passwordResetConfirmSchema = z.object({
  token: accountTokenSchema,
  newPassword: registerSchema.shape.password,
  confirmPassword: z.string().min(1, 'Vui lòng nhập lại mật khẩu mới.'),
}).refine((values) => values.newPassword === values.confirmPassword, {
  message: 'Mật khẩu nhập lại chưa khớp.', path: ['confirmPassword'],
});
