import { useEffect, useRef } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { useQueryClient } from '@tanstack/react-query';
import { useNavigate } from 'react-router-dom';
import { authApi } from '@core/auth/auth.api';
import { useAuthStore } from '@core/auth/auth.store';
import { AUTH_ME_QUERY_KEY } from '@core/auth/useBootstrapAuth';
import { parseApiError } from '@core/api/problem';
import { useUiStore } from '@core/ui/ui.store';
import { registerSchema } from '../auth.schema';
import type { RegisterPayload } from '../types';

export function useRegister() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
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
    let created = false;
    try {
      await authApi.register(values);
      created = true;
      await queryClient.cancelQueries();
      queryClient.clear();
      useAuthStore.getState().clearSession();
      const tokens = await authApi.login({ email: values.email, password: values.password });
      const actor = await authApi.me(tokens.accessToken);
      queryClient.setQueryData(AUTH_ME_QUERY_KEY, actor);
      useAuthStore.getState().setActor(actor);
      useAuthStore.getState().setSession(tokens);
      form.reset();
      navigate(actor.company ? '/home/dashboard' : '/onboarding/company', { replace: true });
    } catch (error) {
      if (created) {
        form.reset();
        navigate('/login', { replace: true, state: { notice: 'Tài khoản đã được tạo. Vui lòng đăng nhập để tiếp tục.' } });
        return;
      }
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
