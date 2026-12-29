import type { UUID } from '@shared/types/common';

export interface CreateCompanyPayload {
  name: string;
  taxCode?: string;
}

export interface CompanyView {
  id: UUID;
  name: string;
  taxCode: string | null;
  ownerUserId: UUID;
  status: string;
}

export interface JoinCompanyPayload {
  companyId: UUID;
  message?: string;
}

export interface JoinRequestCreated {
  id: UUID;
  status: 'PENDING';
}
