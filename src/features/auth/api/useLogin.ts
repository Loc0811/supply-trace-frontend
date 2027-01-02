import { useEffect, useRef } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { useQueryClient } from '@tanstack/react-query';
import { useLocation, useNavigate } from 'react-router-dom';
import { authDestination } from '@core/auth/auth.navigation';
import { authApi } from '@core/auth/auth.api';
import { useAuthStore } from '@core/auth/auth.store';
import { AUTH_ME_QUERY_KEY } from '@core/auth/useBootstrapAuth';
import { parseApiError } from '@core/api/problem';
import { getSessionVersion } from '@core/api/tokens';
import { useUiStore } from '@core/ui/ui.store';
import { loginSchema } from '../auth.schema';
import type { LoginPayload } from '../types';

export function useLogin() {
  const navigate = useNavigate();
  const location = useLocation();
  const queryClient = useQueryClient();
  const mounted = useRef(false);
  useEffect(() => { mounted.current = true; return () => { mounted.current = false; }; }, []);
  const submitting = useRef(false);
  const wasSubmitting = useRef(false);
  const errorRef = useRef<HTMLParagraphElement>(null);
  const form = useForm<LoginPayload>({
    resolver: zodResolver(loginSchema),
    defaultValues: { email: '', password: '' },
    mode: 'onTouched',
  });
  const { errors, isSubmitting } = form.formState;
  const { setFocus } = form;

  useEffect(() => {
    const finished = wasSubmitting.current && !isSubmitting;
    wasSubmitting.current = isSubmitting;
    if (!finished) return;
    const serverField = (['email', 'password'] as const)
      .find((field) => errors[field]?.type === 'server');
    if (serverField) setFocus(serverField);
    else if (errors.root?.server) errorRef.current?.focus();
  }, [errors, isSubmitting, setFocus]);

  const onSubmit = form.handleSubmit(async (values) => {
    if (submitting.current) return;
    submitting.current = true;
    form.clearErrors('root');
    let session = getSessionVersion();
    let credentialsAccepted = false;
    try {
      // Drop the previous account's local context before starting a new login.
      await queryClient.cancelQueries();
      if (!mounted.current || session !== getSessionVersion()) return;
      queryClient.clear();
      useAuthStore.getState().clearSession();
      session = getSessionVersion();

      const tokens = await authApi.login(values);
      if (!mounted.current || session !== getSessionVersion()) return;
      credentialsAccepted = true;
      // Keep the new credentials local until the matching profile is available.
      // Bootstrap then reuses this cache instead of issuing a second /me request.
      const actor = await authApi.me(tokens.accessToken);
      if (!mounted.current || session !== getSessionVersion()) return;
      queryClient.setQueryData(AUTH_ME_QUERY_KEY, actor);
      useAuthStore.getState().setActor(actor);
      useAuthStore.getState().setSession(tokens);
      form.reset();
      navigate(authDestination(actor, location.state?.from), { replace: true });
    } catch (error) {
      if (!mounted.current || session !== getSessionVersion()) return;
      const problem = parseApiError(error);
      if (!credentialsAccepted && problem.status === 403 && (problem.code === 'EMAIL_NOT_VERIFIED' || /email (?:has not been|is not|not) verified/i.test(problem.detail))) {
        try { sessionStorage.setItem('verify-email:pending', values.email); } catch { /* Route state also carries the email. */ }
        navigate('/verify-email', { replace: true, state: { email: values.email, reason: 'unverified' } });
        return;
      }
      if (!credentialsAccepted) {
        for (const field of ['email', 'password'] as const) {
          const message = problem.fieldErrors[field];
          if (message) form.setError(field, { type: 'server', message });
        }
      }
      const message = credentialsAccepted
        ? 'Thông tin đăng nhập đã được xác nhận nhưng chưa thể tải tài khoản. Vui lòng thử lại.'
        : problem.status === 401 ? 'Email hoặc mật khẩu chưa đúng. Vui lòng kiểm tra lại.'
        : problem.status >= 500 ? 'Máy chủ đang gặp sự cố. Vui lòng thử lại sau.'
        : Object.keys(problem.fieldErrors).length ? 'Vui lòng kiểm tra lại các thông tin bên dưới.'
        : problem.detail;
      if (!credentialsAccepted && problem.status === 400) form.setError('root.server', { type: 'server', message });
      else useUiStore.getState().toastError(message);
    } finally {
      submitting.current = false;
    }
  });

  return { form, onSubmit, errorRef };
}
