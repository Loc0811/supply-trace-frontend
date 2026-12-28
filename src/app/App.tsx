import { useBootstrapAuth } from '@core/auth/useBootstrapAuth';
import { useRealtimeSync } from '@core/realtime/useRealtimeSync';
import { ToastContainer } from '@shared/components/ToastContainer';
import { AppRouter } from './router';

export function App() {
  const { isLoading } = useBootstrapAuth();
  useRealtimeSync();

  return (
    <>
      <AppRouter isBootstrapping={isLoading} />
      <ToastContainer />
    </>
  );
}

export default App;
