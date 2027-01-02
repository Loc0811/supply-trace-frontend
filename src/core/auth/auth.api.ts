import { apiClient } from '@core/api/client';
import type { ActorContext, LoginPayload, RegisterPayload, Tokens, UpdateProfilePayload, UserView } from './auth.types';

export const authApi = {
  async register(payload: RegisterPayload): Promise<UserView> {
    const { data } = await apiClient.post<UserView>('/auth/register', payload);
    return data;
  },

  async logout(allDevices: boolean, accessToken: string): Promise<void> {
    await apiClient.post('/auth/logout', { allDevices }, {
      headers: { Authorization: `Bearer ${accessToken}` },
    });
  },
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

  async updateProfile(payload: UpdateProfilePayload): Promise<UserView> {
    const { data } = await apiClient.patch<UserView>('/auth/me', payload);
    return data;
  },
};
