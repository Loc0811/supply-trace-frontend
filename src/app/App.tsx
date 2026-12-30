import { useBootstrapAuth } from '@core/auth/useBootstrapAuth';
import { useRealtimeSync } from '@core/realtime/useRealtimeSync';
import { ToastContainer } from '@shared/components/ToastContainer';
import { AppRouter } from './router';
import { useEffect } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { AUTH_LOGOUT_EVENT } from '@core/api/tokens';
import { stompManager } from '@core/realtime/stompClient';

export function App() {
  const { isLoading, isFetching, error, refetch } = useBootstrapAuth();
  const queryClient = useQueryClient();
  useEffect(() => {
    const clear = () => { void queryClient.cancelQueries(); queryClient.clear(); stompManager.disconnect(); };
    window.addEventListener(AUTH_LOGOUT_EVENT, clear);
    return () => window.removeEventListener(AUTH_LOGOUT_EVENT, clear);
  }, [queryClient]);
  useRealtimeSync();

  return (
    <>
      <AppRouter isBootstrapping={isLoading} isRetryingSession={isFetching} sessionError={Boolean(error)} retrySession={() => void refetch()} />
      <ToastContainer />
    </>
  );
}

export default App;
