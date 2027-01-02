import type { BundleCode } from '@shared/types/common';

export interface Workspace {
  id: string;
  name: string;
  description: string | null;
  status: string;
  ownerCompanyId: string;
  ownerCompanyName: string;
}

/** GET /workspaces returns SQL column names; POST/PATCH return camelCase. */
export interface WorkspaceListItem extends Omit<Workspace, 'ownerCompanyId' | 'ownerCompanyName'> {
  owner_company_id: string;
  owner_company_name: string;
}

export type WorkspaceView = Omit<Workspace, 'ownerCompanyName'>;

export interface WorkspaceDiscoveryItem {
  id: string;
  name: string;
  description: string | null;
  owner_company_id: string;
  owner_company_name: string;
  created_at: string;
  partner_count: number;
  relation_status: 'NONE' | 'PENDING' | 'ACTIVE' | 'SUSPENDED';
}

export interface WorkspaceJoinRequest {
  id: string;
  workspace_id: string;
  workspace_name: string;
  owner_company_name: string;
  message: string | null;
  status: 'PENDING' | 'APPROVED' | 'REJECTED';
  created_at: string;
  reviewed_at: string | null;
}

export interface WorkspacePayload {
  name: string;
  description?: string;
}

export interface WorkspaceJoinPayload {
  workspaceId: string;
  message?: string;
}

export interface WorkspaceJoinCreated {
  id: string;
  status: string;
}

/** id is workspaceCompanyId, distinct from the business company_id. */
export interface WorkspacePartner {
  id: string;
  company_id: string;
  name: string;
  status: 'ACTIVE' | 'SUSPENDED' | 'LEFT';
  joined_at: string;
  left_at: string | null;
  permissions: string[];
  bundles: BundleCode[];
}

export interface WorkspaceIncomingRequest {
  id: string;
  company_id: string;
  name: string;
  status: 'PENDING' | 'APPROVED' | 'REJECTED';
  message: string | null;
  requested_by: string;
  created_at: string;
}

export type WorkspacePartnerStatusAction = 'suspend' | 'remove' | 'reactivate';

export interface WorkspacePermissionDefinition {
  code: string;
  scope: 'SYSTEM' | 'COMPANY' | 'WORKSPACE';
  description: string;
  bundle_code?: BundleCode | null;
}

export interface WorkspaceRole {
  id: string;
  name: string;
  status: 'ACTIVE' | 'INACTIVE';
  systemDefault: boolean;
  permissions: string[];
}

/** id is workspaceMembershipId; company_membership_id is used only when adding. */
export interface WorkspaceMember {
  id: string;
  company_membership_id: string;
  user_id: string;
  full_name: string;
  avatar_file_id?: string | null;
  avatar_url?: string | null;
  status: 'ACTIVE' | 'REVOKED';
  roles: Pick<WorkspaceRole, 'id' | 'name' | 'status'>[];
}

export interface WorkspaceEmployee {
  id: string;
  user_id: string;
  full_name: string;
  email: string;
  avatar_file_id?: string | null;
  avatar_url?: string | null;
  status: 'ACTIVE' | 'SUSPENDED' | 'LEFT';
}
