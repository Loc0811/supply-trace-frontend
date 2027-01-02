import type { BundleCode, UUID } from '@shared/types/common';

export interface PermissionDefinition {
  code: string;
  scope: 'SYSTEM' | 'COMPANY' | 'WORKSPACE';
  description: string;
  bundle_code?: BundleCode | null;
}

export interface CompanyRole {
  id: UUID;
  name: string;
  status: 'ACTIVE' | 'INACTIVE';
  systemDefault: boolean;
  permissions: string[];
}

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

export interface OwnershipTransferView {
  id: UUID;
  companyId: UUID;
  fromUserId: UUID;
  fromUserName: string;
  toUserId: UUID;
  toUserName: string;
  status: 'PENDING' | 'ACCEPTED' | 'REJECTED' | 'CANCELLED' | 'EXPIRED';
  createdAt: string;
  expiresAt: string;
  resolvedAt: string | null;
}

export interface JoinCompanyPayload {
  companyId: UUID;
  message?: string;
}

export interface JoinRequestCreated {
  id: UUID;
  status: 'PENDING';
}

export interface CompanyDiscoveryItem {
  id: UUID;
  name: string;
  taxCode: string | null;
  createdAt: string;
  memberCount: number;
  bundles: BundleCode[];
  relationStatus: 'NONE' | 'PENDING' | 'ACTIVE' | 'SUSPENDED';
}

export interface CompanyJoinRequestItem {
  id: UUID;
  companyId: UUID;
  companyName: string;
  taxCode: string | null;
  message: string | null;
  status: 'PENDING' | 'APPROVED' | 'REJECTED' | 'CANCELLED';
  createdAt: string;
  reviewedAt: string | null;
}

export interface UpdateCompanyPayload {
  name: string;
  taxCode?: string;
}

export interface CompanyBundle {
  code: BundleCode;
  name: string;
  enabled: boolean;
}

export interface CompanyMemberRole {
  id: UUID;
  name: string;
  status: CompanyRole['status'];
  is_system_default: boolean;
}

export interface CompanyMemberWorkspaceRole {
  id: UUID;
  name: string;
  status: CompanyRole['status'];
}

export interface CompanyMemberWorkspace {
  workspace_id: UUID;
  workspace_name: string;
  roles: CompanyMemberWorkspaceRole[];
}

export interface CompanyMember {
  id: UUID;
  user_id: UUID;
  full_name: string;
  email: string;
  phone?: string | null;
  gender?: 'MALE' | 'FEMALE' | 'OTHER' | null;
  avatar_file_id?: UUID | null;
  avatar_url?: string | null;
  user_status?: string | null;
  email_verified_at?: string | null;
  user_created_at?: string | null;
  status: 'ACTIVE' | 'SUSPENDED' | 'LEFT';
  joined_at: string;
  left_at: string | null;
  roles: CompanyMemberRole[];
  workspaces?: CompanyMemberWorkspace[];
}

export interface CompanyJoinRequest {
  id: UUID;
  user_id: UUID;
  full_name: string;
  message: string | null;
  status: 'PENDING' | 'APPROVED' | 'REJECTED';
  created_at: string;
  reviewed_by: UUID | null;
  reviewed_at: string | null;
}

export interface CompanyWorkspace {
  id: UUID;
  name: string;
  description: string | null;
  status: string;
  owner_company_id: UUID;
}
