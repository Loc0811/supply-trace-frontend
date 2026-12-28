import { apiClient } from '@core/api/client';
import type { ActorContext, LoginPayload, Tokens } from './auth.types';

export const authApi = {
  async login(payload: LoginPayload): Promise<Tokens> {
    const { data } = await apiClient.post<Tokens>('/auth/login', payload);
    return data;
  },

  async me(accessToken: string): Promise<ActorContext> {
    const { data } = await apiClient.get<ActorContext>('/auth/me', {
      headers: { Authorization: `Bearer ${accessToken}` },
    });
    return data;
  },
};
