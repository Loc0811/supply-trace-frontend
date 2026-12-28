import { useRef, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { useNavigate } from 'react-router-dom';
import { authApi } from './auth.api';
import { useAuthStore } from './auth.store';
import { stompManager } from '@core/realtime/stompClient';
import { useUiStore } from '@core/ui/ui.store';

export function useLogout() {
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const pending = useRef(false);
  const [isPending, setIsPending] = useState(false);
  const logout = async (allDevices = false) => {
    if (pending.current) return;
    pending.current = true;
    setIsPending(true);
    const access = useAuthStore.getState().accessToken;
    // Invalidate in-flight refresh before waiting for the server.
    useAuthStore.getState().clearSession();
    stompManager.disconnect();
    void queryClient.cancelQueries();
    queryClient.clear();
    useUiStore.getState().clearToasts();
    navigate('/login', { replace: true });
    try {
      if (access) await authApi.logout(allDevices, access);
    } catch {
      useUiStore.getState().toastWarning('Đã đăng xuất trên trình duyệt này', 'Chưa xác nhận được việc thu hồi phiên trên máy chủ.');
    } finally {
      pending.current = false;
      setIsPending(false);
    }
  };
  return { logout, isPending };
}
