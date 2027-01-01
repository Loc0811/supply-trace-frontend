import type { BundleCode, UUID } from '@shared/types/common';

export interface UserView {
  id: UUID;
  email: string;
  fullName: string;
  status: string;
  emailVerifiedAt: string | null;
}

export interface Tokens {
  accessToken: string;
  refreshToken: string;
  tokenType: string;
  expiresIn: number;
}

export interface CompanyActor {
  companyId: UUID;
  membershipId: UUID;
  owner: boolean;
}

/**
 * Matches AccessQueryRepository.workspaceSummary() SQL columns from GET /api/v1/auth/me.
 */
export interface WorkspaceSummary {
  id: UUID;
  name: string;
  workspace_company_id: UUID;
}

export interface ActorContext {
  user: UserView;
  systemRoles: string[];
  company: CompanyActor | null;
  bundles: BundleCode[];
  workspaces: WorkspaceSummary[];
}

export interface LoginPayload {
  email: string;
  password: string;
}

export interface RegisterPayload {
  email: string;
  password: string;
  fullName: string;
}
