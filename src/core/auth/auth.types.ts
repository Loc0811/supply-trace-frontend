import type { BundleCode, UUID } from '@shared/types/common';

export type UserGender = 'MALE' | 'FEMALE' | 'OTHER';

export interface UserView {
  id: UUID;
  email: string;
  fullName: string;
  status: string;
  emailVerifiedAt: string | null;
  phone?: string | null;
  gender?: UserGender | null;
  avatarFileId?: UUID | null;
  avatarUrl?: string | null;
}

export interface UpdateProfilePayload {
  fullName?: string;
  phone?: string;
  gender?: UserGender;
  avatarFileId?: UUID;
  clearPhone?: boolean;
  clearGender?: boolean;
  clearAvatar?: boolean;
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
  permissions?: string[];
}

export interface ActorContext {
  user: UserView;
  systemRoles: string[];
  company: CompanyActor | null;
  bundles: BundleCode[];
  companyPermissions?: string[];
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
