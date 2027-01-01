import { useEffect, useRef } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { useNavigate } from 'react-router-dom';
import { authApi } from '@core/auth/auth.api';
import { getSessionVersion } from '@core/api/tokens';
import { parseApiError } from '@core/api/problem';
import { useUiStore } from '@core/ui/ui.store';
import { registerSchema } from '../auth.schema';
import type { RegisterPayload } from '../types';
import { emailCooldownKey, startEmailCooldown } from './useEmailCooldown';

export function useRegister() {
  const navigate = useNavigate();
  const mounted = useRef(false);
  useEffect(() => { mounted.current = true; return () => { mounted.current = false; }; }, []);
  const submitting = useRef(false);
  const wasSubmitting = useRef(false);
  const errorRef = useRef<HTMLParagraphElement>(null);
  const form = useForm<RegisterPayload>({
    resolver: zodResolver(registerSchema), mode: 'onTouched',
    defaultValues: { fullName: '', email: '', password: '' },
  });
  const { errors, isSubmitting } = form.formState;
  const { setFocus } = form;
  useEffect(() => {
    const finished = wasSubmitting.current && !isSubmitting;
    wasSubmitting.current = isSubmitting;
    if (!finished) return;
    const field = (['fullName', 'email', 'password'] as const).find((name) => errors[name]?.type === 'server');
    if (field) setFocus(field);
    else if (errors.root?.server) errorRef.current?.focus();
  }, [errors, isSubmitting, setFocus]);

  const onSubmit = form.handleSubmit(async (values) => {
    if (submitting.current) return;
    submitting.current = true;
    form.clearErrors('root');
    const session = getSessionVersion();
    try {
      await authApi.register(values);
      if (!mounted.current || session !== getSessionVersion()) return;
      startEmailCooldown(emailCooldownKey('verification', values.email));
      try { sessionStorage.setItem('verify-email:pending', values.email); } catch { /* Route state also carries the email. */ }
      form.reset();
      navigate('/verify-email', { replace: true, state: { email: values.email, reason: 'registered' } });
    } catch (error) {
      if (!mounted.current || session !== getSessionVersion()) return;
      const problem = parseApiError(error);
      for (const field of ['fullName', 'email', 'password'] as const) {
        const message = problem.fieldErrors[field];
        if (message) form.setError(field, { type: 'server', message });
      }
      const message = problem.status === 409 ? 'Email này đã được sử dụng. Vui lòng đăng nhập hoặc dùng email khác.'
        : problem.status === 400 ? 'Thông tin đăng ký chưa hợp lệ. Vui lòng kiểm tra lại các trường bên dưới.'
        : problem.status === 429 ? `Bạn gửi yêu cầu quá nhanh. Vui lòng thử lại${problem.retryAfterSeconds ? ` sau ${problem.retryAfterSeconds} giây` : ' sau ít phút'}.`
        : problem.status >= 500 ? 'Máy chủ đang gặp sự cố. Vui lòng thử lại sau.'
        : problem.status === 0 ? 'Không thể kết nối tới máy chủ. Kiểm tra lại kết nối mạng.'
        : 'Chưa thể tạo tài khoản. Vui lòng thử lại sau.';
      if (problem.status === 400) form.setError('root.server', { type: 'server', message });
      else useUiStore.getState().toastError(message);
    } finally {
      submitting.current = false;
    }
  });
  return { form, onSubmit, errorRef };
}
