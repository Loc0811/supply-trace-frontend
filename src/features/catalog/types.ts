export interface UnitView {
  id: string;
  code: string;
  name: string;
  allowsFraction: boolean;
  active: boolean;
}

export interface LocationView {
  id: string;
  companyId: string;
  workspaceId: string | null;
  name: string;
  address: string;
  latitude: number | null;
  longitude: number | null;
  status: 'ACTIVE' | 'INACTIVE';
}

export interface LocationCreate {
  name: string;
  address: string;
  workspaceId?: string;
  latitude?: number;
  longitude?: number;
}

export interface LocationUpdate extends Partial<LocationCreate> {
  status?: LocationView['status'];
  clearCoordinates?: boolean;
}

export interface Product {
  id: string;
  code: string;
  name: string;
  status: 'ACTIVE' | 'INACTIVE';
  version: number;
  imageFileId?: string | null;
  imageUrl?: string | null;
}

export interface SupplierProduct extends Product {
  companyId: string;
  description: string | null;
}

export interface WorkspaceProduct extends Product {
  workspaceId: string;
  unitId: string;
  specification: Record<string, unknown>;
}

export type ProductPayload<T extends Product> = Omit<T, 'id' | 'version' | 'companyId' | 'workspaceId' | 'status' | 'imageUrl'> & {
  status?: Product['status'];
  imageFileId?: string | null;
  clearImage?: boolean;
};

export interface MappingWorkspaceOption {
  workspaceId: string;
  workspaceName: string;
  ownerCompanyName: string;
  canRequest: boolean;
  hasPendingProposal: boolean;
  approvedCount: number;
}

export type WorkspaceCreate = Pick<WorkspaceProduct, 'code' | 'name' | 'unitId'> & {
  specification?: WorkspaceProduct['specification'];
};

export interface ApproveRequest {
  workspaceProductId?: string;
  newWorkspaceProduct?: WorkspaceCreate;
  note?: string;
}

export interface ProductMapping {
  id: string;
  workspaceId: string;
  supplierCompanyId: string;
  supplierCompanyName: string;
  supplierProductId: string;
  supplierProductCode: string;
  supplierProductName: string;
  supplierProductDescription: string | null;
  supplierProductStatus: Product['status'];
  workspaceProductId: string | null;
  workspaceProductCode: string | null;
  workspaceProductName: string | null;
  workspaceProductStatus: Product['status'] | null;
  unitId: string | null;
  unitCode: string | null;
  unitName: string | null;
  status: 'PENDING' | 'APPROVED' | 'REJECTED' | 'DISABLED';
  requestedBy: string;
  requestedAt: string;
  approvedBy: string | null;
  approvedAt: string | null;
  reviewNote: string | null;
}

export type MappingDecision = 'approve' | 'reject' | 'disable';

export interface MappingScope {
  companyId: string;
  workspaceId: string;
}
