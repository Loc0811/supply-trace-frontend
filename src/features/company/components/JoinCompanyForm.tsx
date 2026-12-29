import { useRef, useState } from 'react';
import { useForm } from 'react-hook-form';
import { z } from 'zod';
import { CheckCircle2 } from 'lucide-react';
import { getSessionVersion } from '@core/api/tokens';
import { parseApiError } from '@core/api/problem';
import { useAuthStore } from '@core/auth/auth.store';
import { useUiStore } from '@core/ui/ui.store';
import { Button } from '@shared/components/Button';
import { FormField } from '@shared/components/FormField';
import { Input } from '@shared/components/Input';
import { controlClassName } from '@shared/components/formStyles';
import { companyApi } from '../api/company.api';
import { useCompanyContext } from '../api/useCompanyContext';
import type { JoinCompanyPayload, JoinRequestCreated } from '../types';

type PendingRequest = JoinRequestCreated & { companyId: string };

function readPendingRequest(key: string): PendingRequest | null {
  try {
    const item: unknown = JSON.parse(sessionStorage.getItem(key) ?? 'null');
    const result = z.object({
      id: z.string().uuid(),
      companyId: z.string().uuid(),
      status: z.literal('PENDING'),
    }).safeParse(item);
    return result.success ? result.data : null;
  } catch {
    return null;
  }
}

export function JoinCompanyForm() {
  const userId = useAuthStore((state) => state.actor?.user.id);
  const storageKey = `supply-trace:company-join:${userId}`;
  const [pending, setPending] = useState(() => readPendingRequest(storageKey));
  const [checking, setChecking] = useState(false);
  const [notice, setNotice] = useState('');
  const [canCheck, setCanCheck] = useState(false);
  const lock = useRef(false);
  const refreshContext = useCompanyContext();
  const form = useForm<JoinCompanyPayload>({ defaultValues: { companyId: '', message: '' }, mode: 'onTouched' });
  const { register, formState: { errors, isSubmitting } } = form;
  const submit = form.handleSubmit(async (values) => {
    if (lock.current) return;
    lock.current = true;
    form.clearErrors('root');
    setCanCheck(false);
    const version = getSessionVersion();
    try {
      const result = await companyApi.join({ companyId: values.companyId, message: values.message?.trim() || undefined });
      if (version !== getSessionVersion()) return;
      const request = { ...result, companyId: values.companyId };
      setPending(request);
      try { sessionStorage.setItem(storageKey, JSON.stringify(request)); } catch { /* The server has already accepted the request. */ }
    } catch (error) {
      if (version !== getSessionVersion()) return;
      const problem = parseApiError(error);
      for (const field of ['companyId', 'message'] as const) {
        if (problem.fieldErrors[field]) form.setError(field, { type: 'server', message: problem.fieldErrors[field] }, { shouldFocus: true });
      }
      const message = problem.status === 409 ? 'Yêu cầu có thể đã được gửi hoặc tài khoản đã thuộc công ty. Hãy kiểm tra lại trạng thái trước khi gửi tiếp.'
        : problem.status === 422 ? 'Công ty chưa thể tiếp nhận yêu cầu gia nhập.'
        : problem.status === 400 ? 'Thông tin chưa hợp lệ. Vui lòng kiểm tra lại.'
        : problem.status === 404 ? 'Không tìm thấy công ty. Vui lòng kiểm tra mã công ty.'
        : problem.status === 429 ? 'Bạn gửi yêu cầu quá nhanh. Vui lòng thử lại sau ít phút.'
        : 'Chưa thể gửi yêu cầu. Kiểm tra kết nối và thử lại.';
      if (problem.status === 400) form.setError('root.server', { message });
      else useUiStore.getState().toastError(message);
      setCanCheck(problem.status === 409 || problem.status === 0 || problem.status >= 500);
    } finally { lock.current = false; }
  });
  const check = async () => {
    if (checking) return;
    setChecking(true);
    setNotice('');
    try {
      if (await refreshContext()) {
        try { sessionStorage.removeItem(storageKey); } catch { /* Local history is optional. */ }
      } else {
        setNotice('Chưa ghi nhận bạn là thành viên công ty. Yêu cầu có thể vẫn đang chờ xét duyệt.');
      }
    } catch {
      useUiStore.getState().toastError('Chưa thể kiểm tra trạng thái. Vui lòng thử lại.');
    } finally {
      setChecking(false);
    }
  };
  const startAnotherRequest = () => {
    if (checking) return;
    try { sessionStorage.removeItem(storageKey); } catch { /* Allow entering another company even when storage is unavailable. */ }
    form.reset();
    setNotice('');
    setCanCheck(false);
    setPending(null);
  };

  if (pending) return <section className="max-w-2xl rounded-md border border-outline-variant bg-surface-container-low p-6 sm:p-8" aria-labelledby="join-sent-title">
    <CheckCircle2 className="mb-5 text-link" size={44} aria-hidden="true" />
    <h2 id="join-sent-title" className="text-2xl font-bold">Đã gửi yêu cầu gia nhập</h2>
    <p className="mt-3 text-on-surface-variant">Yêu cầu đang chờ công ty xét duyệt (PENDING).</p>
    <p className="mt-3 break-all text-sm text-on-surface-variant">Mã công ty: {pending.companyId}</p>
    {notice && <p role="status" className="mt-4 text-sm leading-6">{notice}</p>}
    <div className="mt-6 flex flex-wrap gap-3">
      <Button loading={checking} onClick={() => void check()}>Kiểm tra lại trạng thái</Button>
      <Button variant="secondary" disabled={checking} onClick={startAnotherRequest}>Gửi yêu cầu tới công ty khác</Button>
    </div>
    <p className="mt-3 text-sm leading-6 text-on-surface-variant">Nhập mã công ty khác không hủy yêu cầu đã gửi.</p>
  </section>;

  return <section className="max-w-3xl rounded-md border border-outline-variant bg-surface-container-low p-5 sm:p-8" aria-labelledby="join-company-title">
    <h2 id="join-company-title" className="text-xl font-bold">Gia nhập công ty</h2>
    <p className="mb-6 mt-3 text-sm leading-6 text-on-surface-variant">Nhập mã công ty (UUID) do quản trị viên cung cấp để gửi yêu cầu gia nhập. Hiện chưa hỗ trợ tra cứu công ty theo tên hoặc mã số thuế.</p>
    <form onSubmit={submit} noValidate aria-busy={isSubmitting}>
      {errors.root?.server && <p role="alert" className="mb-5 rounded-md border border-red-200 bg-red-50 p-3 text-sm text-error">{errors.root.server.message}</p>}
      <fieldset disabled={isSubmitting} className="flex min-w-0 flex-col gap-5 border-0 p-0">
        <Input {...register('companyId', { setValueAs: (value: string) => value.trim(), required: 'Vui lòng nhập mã công ty.', validate: (value) => z.string().uuid().safeParse(value).success || 'Mã công ty phải đúng định dạng UUID.' })} label="Mã công ty" required placeholder="xxxxxxxx-xxxx-xxxx-xxxx-xxxxxxxxxxxx" autoComplete="off" error={errors.companyId?.message} />
        <FormField id="join-message" label="Lời nhắn (không bắt buộc)" error={errors.message?.message}>
          <textarea id="join-message" {...register('message', { maxLength: { value: 2000, message: 'Lời nhắn tối đa 2000 ký tự.' } })} maxLength={2000} rows={4} className={controlClassName} aria-invalid={Boolean(errors.message)} aria-describedby={errors.message ? 'join-message-error' : undefined} />
        </FormField>
        <Button type="submit" loading={isSubmitting} className="self-start">Gửi yêu cầu gia nhập</Button>
      </fieldset>
    </form>
    {canCheck && <Button variant="secondary" className="mt-3" loading={checking} onClick={() => void check()}>Kiểm tra lại trạng thái</Button>}
    {notice && <p role="status" className="mt-4 text-sm">{notice}</p>}
  </section>;
}
