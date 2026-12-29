import { apiClient } from '@core/api/client';
import { withIdempotencyKey } from '@core/api/idempotency';
import type { CompanyView, CreateCompanyPayload, JoinCompanyPayload, JoinRequestCreated } from '../types';

export const companyApi = {
  async create(payload: CreateCompanyPayload, attemptKey: string): Promise<CompanyView> {
    const { data } = await apiClient.post<CompanyView>('/companies', payload, withIdempotencyKey(attemptKey));
    return data;
  },
  async join({ companyId, message }: JoinCompanyPayload): Promise<JoinRequestCreated> {
    const { data } = await apiClient.post<JoinRequestCreated>(`/companies/${companyId}/join-requests`, { message });
    return data;
  },
};
