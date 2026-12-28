import { useEffect } from 'react';
import { useQuery } from '@tanstack/react-query';
import { apiClient } from '@core/api/client';
import { useAuthStore } from './auth.store';
import type { ActorContext } from './auth.types';

export const AUTH_ME_QUERY_KEY = ['auth', 'me'] as const;

export function useBootstrapAuth() {
  const isAuthenticated = useAuthStore((s) => s.isAuthenticated);
  const setActor = useAuthStore((s) => s.setActor);

  const query = useQuery({
    queryKey: AUTH_ME_QUERY_KEY,
    queryFn: async () => {
      const { data } = await apiClient.get<ActorContext>('/auth/me');
      return data;
    },
    enabled: isAuthenticated,
    staleTime: 60_000,
    retry: false,
  });

  useEffect(() => {
    if (query.data) {
      setActor(query.data);
    }
  }, [query.data, setActor]);

  useEffect(() => {
    if (!isAuthenticated) {
      setActor(null);
    }
  }, [isAuthenticated, setActor]);

  return {
    actor: query.data ?? null,
    isLoading: isAuthenticated && query.isLoading,
    refetch: query.refetch,
  };
}
