import { useBootstrapAuth } from '@core/auth/useBootstrapAuth';
import { useRealtimeSync } from '@core/realtime/useRealtimeSync';
import { ToastContainer } from '@shared/components/ToastContainer';
import { AppRouter } from './router';
import { useEffect } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { useLocation } from 'react-router-dom';
import { AUTH_LOGOUT_EVENT } from '@core/api/tokens';
import { stompManager } from '@core/realtime/stompClient';

export function App() {
  const queryClient = useQueryClient();
  const pathname = useLocation().pathname.replace(/\/+$/, '');
  const publicPage = pathname.startsWith('/trace/') || ['/forgot-password', '/reset-password', '/verify-email'].includes(pathname);
  useEffect(() => {
    const clear = () => { void queryClient.cancelQueries(); queryClient.clear(); stompManager.disconnect(); };
    window.addEventListener(AUTH_LOGOUT_EVENT, clear);
    return () => window.removeEventListener(AUTH_LOGOUT_EVENT, clear);
  }, [queryClient]);
  return (
    <>
      {publicPage ? <AppRouter isBootstrapping={false} /> : <SessionRouter />}
      <ToastContainer />
    </>
  );
}

function SessionRouter() {
  const { isLoading } = useBootstrapAuth();
  useRealtimeSync();
  return <AppRouter isBootstrapping={isLoading} />;
}

export default App;
