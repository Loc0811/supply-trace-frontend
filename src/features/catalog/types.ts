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

export type ProductPayload<T extends Product> = Omit<T, 'id' | 'version' | 'companyId' | 'workspaceId' | 'status'> & {
  status?: Product['status'];
};
