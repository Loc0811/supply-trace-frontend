import { useRef, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { useNavigate } from 'react-router-dom';
import { getSessionVersion } from '@core/api/tokens';
import { useAuthStore } from '@core/auth/auth.store';
import type { ActorContext } from '@core/auth/auth.types';
import { AUTH_ME_QUERY_KEY } from '@core/auth/useBootstrapAuth';
import { Button } from '@shared/components/Button';
import { ConfirmModal } from '@shared/components/ConfirmModal';
import { companyApi } from '../api/company.api';
import { companyError } from '../api/company.errors';

export function LeaveCompanyButton({ companyId, companyName }: { companyId: string; companyName: string }) {
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState('');
  const left = useRef(false);
  const lock = useRef(false);
  const leave = async () => {
    if (lock.current) return;
    lock.current = true;
    setPending(true); setError('');
    const version = getSessionVersion();
    try {
      if (!left.current) {
        await companyApi.leave(companyId);
        if (version !== getSessionVersion()) return;
        left.current = true;
      }
      await queryClient.cancelQueries({ predicate: (query) => query.queryKey[0] !== 'auth' });
      await queryClient.invalidateQueries({ queryKey: AUTH_ME_QUERY_KEY }, { throwOnError: true });
      if (version !== getSessionVersion()) return;
      const actor = queryClient.getQueryData<ActorContext>(AUTH_ME_QUERY_KEY);
      if (!actor || actor.company?.companyId === companyId) throw new Error('Chưa đồng bộ tài khoản.');
      useAuthStore.getState().setActor(actor);
      queryClient.removeQueries({ predicate: (query) => query.queryKey[0] !== 'auth' });
      navigate(actor.company ? '/home/dashboard' : '/onboarding/company', { replace: true });
    } catch (cause) {
      if (version !== getSessionVersion()) return;
      setError(left.current ? 'Bạn đã rời công ty. Vui lòng thử lại để tải thông tin tài khoản.' : companyError(cause, 'Chưa thể rời công ty. Vui lòng thử lại.'));
      setOpen(false);
    } finally {
      lock.current = false;
      setPending(false);
    }
  };
  return <div className="max-w-xs">
    <Button variant="secondary" className="min-h-11 text-error" disabled={pending} onClick={() => left.current ? void leave() : setOpen(true)}>{left.current ? 'Thử lại tải thông tin' : 'Rời công ty'}</Button>
    {error && <p role="alert" className="mt-3 text-sm text-error">{error}</p>}
    <ConfirmModal isOpen={open} title="Rời công ty?" description={`Bạn muốn rời ${companyName}? Bạn sẽ mất quyền truy cập dữ liệu và workspace của công ty. Chủ sở hữu cần chuyển quyền sở hữu trước khi rời công ty.`} confirmLabel="Rời công ty" isPending={pending} onConfirm={() => void leave()} onClose={() => setOpen(false)} />
  </div>;
}
