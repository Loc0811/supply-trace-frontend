import { useRef, useState } from 'react';
import { useForm } from 'react-hook-form';
import { useQueryClient } from '@tanstack/react-query';
import { createIdempotencyKey } from '@core/api/idempotency';
import { getSessionVersion } from '@core/api/tokens';
import { parseApiError } from '@core/api/problem';
import { useUiStore } from '@core/ui/ui.store';
import { companyApi } from './company.api';
import { useCompanyContext } from './useCompanyContext';
import type { CompanyView, CreateCompanyPayload } from '../types';

export function useCreateCompany() {
  const queryClient = useQueryClient();
  const refreshContext = useCompanyContext();
  const attempt = useRef<{ payload: string; key: string } | null>(null);
  const lock = useRef(false);
  const [created, setCreated] = useState<CompanyView | null>(null);
  const form = useForm<CreateCompanyPayload>({ defaultValues: { name: '', taxCode: '' }, mode: 'onTouched' });
  const onSubmit = form.handleSubmit(async (values) => {
    if (lock.current) return;
    lock.current = true;
    form.clearErrors('root');
    const version = getSessionVersion();
    let company = created;
    try {
      if (!company) {
        const payload = { name: values.name.trim(), taxCode: values.taxCode?.trim() || undefined };
        const serialized = JSON.stringify(payload);
        if (attempt.current?.payload !== serialized) attempt.current = { payload: serialized, key: createIdempotencyKey('create-company') };
        company = await companyApi.create(payload, attempt.current.key);
        if (version !== getSessionVersion()) return;
        setCreated(company);
        queryClient.setQueryData(['company', company.id], company);
      }
      if (!await refreshContext()) throw new Error('Chưa thể đồng bộ thông tin công ty.');
    } catch (error) {
      if (version !== getSessionVersion()) return;
      const problem = parseApiError(error);
      for (const field of ['name', 'taxCode'] as const) {
        if (problem.fieldErrors[field]) form.setError(field, { type: 'server', message: problem.fieldErrors[field] }, { shouldFocus: true });
      }
      const message = company ? 'Công ty đã được tạo. Vui lòng thử lại để tải thông tin, không cần tạo lại.'
        : problem.status === 400 ? 'Thông tin công ty chưa hợp lệ. Vui lòng kiểm tra lại.'
        : problem.status === 409 ? 'Thông tin bị trùng hoặc tài khoản đã thuộc một công ty. Vui lòng kiểm tra lại.'
        : problem.status === 422 ? 'Chưa thể tạo công ty với thông tin này. Vui lòng kiểm tra lại.'
        : problem.status === 429 ? `Bạn gửi yêu cầu quá nhanh. Vui lòng thử lại${problem.retryAfterSeconds ? ` sau ${problem.retryAfterSeconds} giây` : ' sau ít phút'}.`
        : 'Chưa thể tạo công ty. Kiểm tra kết nối và thử lại.';
      if (!company && problem.status === 400) form.setError('root.server', { message });
      else useUiStore.getState().toastError(message);
    } finally { lock.current = false; }
  });
  return { form, onSubmit, created };
}
