export const batchStatuses = {
  PREPARING: 'Chuẩn bị', READY: 'Sẵn sàng', ALLOCATED: 'Đã vào chuyến',
  IN_TRANSIT: 'Đang giao', RECEIVED: 'Đã nhận', REJECTED_ON_DELIVERY: 'Bị từ chối nhận', CANCELLED: 'Đã hủy',
} as const;

export interface BatchView {
  id: string;
  orderId: string;
  awardId: string;
  supplierCompanyId: string;
  supplierProductId: string;
  productionCycleId: string | null;
  code: string;
  preparedQuantity: number | null;
  unitId: string;
  status: keyof typeof batchStatuses;
  readyAt: string | null;
  cancelledAt: string | null;
  version: number;
  certificateRevisionIds: string[];
  shippingResponsibility?: 'SUPPLIER_ARRANGED' | 'BUYER_PICKUP' | null;
}

export type BatchChange =
  | { action: 'preparation'; payload: { productionCycleId?: string; preparedQuantity?: number } }
  | { action: 'certificates'; payload: { certificateRevisionIds: string[] } }
  | { action: 'ready' };

export interface BatchOrderSummary {
  id: string;
  workspaceId: string;
  code: string;
  requestedQuantity: number;
  unitId: string;
  status: string;
}

export interface TracePublication {
  id: string; batchId: string; publicToken: string; status: 'PUBLISHED' | 'SUSPENDED';
  revisionNumber: number; publishedAt: string; publicUrl: string;
}
