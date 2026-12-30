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


