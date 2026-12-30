export type ProductionType = 'CROP' | 'LIVESTOCK' | 'AQUACULTURE' | 'PACKAGING_BATCH';
export type CycleStatus = 'ACTIVE' | 'COMPLETED' | 'CANCELLED';

export const productionTypes: Record<ProductionType, string> = {
  CROP: 'Trồng trọt',
  LIVESTOCK: 'Chăn nuôi',
  AQUACULTURE: 'Nuôi trồng thủy sản',
  PACKAGING_BATCH: 'Đóng gói',
};

export const cycleStatuses: Record<CycleStatus, string> = {
  ACTIVE: 'Đang hoạt động',
  COMPLETED: 'Hoàn tất',
  CANCELLED: 'Đã hủy',
};

export interface CycleView {
  id: string;
  name: string;
  supplierProductId: string;
  productionType: ProductionType;
  locationId: string | null;
  startedOn: string;
  expectedEndOn: string | null;
  endedOn: string | null;
  status: CycleStatus;
  version: number;
}

export interface CycleCreate {
  name: string;
  supplierProductId: string;
  productionType: ProductionType;
  locationId?: string;
  startedOn: string;
  expectedEndOn?: string;
}

export interface CycleUpdate {
  name: string;
  locationId?: string;
  expectedEndOn?: string;
  endedOn?: string;
  status: CycleStatus;
  version: number;
}
