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
