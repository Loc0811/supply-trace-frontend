export interface OrderScope {
  companyId: string;
  workspaceId: string;
}

export const orderStatuses = {
  DRAFT: 'Bản nháp',
  OPEN_FOR_BIDDING: 'Đang mở thầu',
  OPEN_DIRECT: 'Chờ phản hồi',
  BIDDING_CLOSED: 'Chờ chọn',
  AWARDED: 'Đã chọn',
  COMPLETED: 'Hoàn tất',
  CANCELLED: 'Đã hủy',
} as const;

export const selectionMethods = { DIRECT: 'Mời trực tiếp', BIDDING: 'Đấu thầu' } as const;
export const shippingOptions = {
  SUPPLIER_ARRANGED: 'Nhà cung cấp giao',
  BUYER_PICKUP: 'Bên mua tự lấy hàng',
} as const;

export interface OrderProduct {
  code?: string;
  name?: string;
  unitCode?: string;
  specification?: Record<string, unknown>;
}

export interface SupplyOrder {
  id: string;
  workspaceId: string;
  workspaceProductId: string;
  code: string;
  selectionMethod: keyof typeof selectionMethods;
  shippingResponsibility: keyof typeof shippingOptions;
  requestedQuantity: number;
  unitId: string;
  productSnapshot: OrderProduct;
  bidDeadline: string | null;
  biddingClosedAt: string | null;
  deliveryDeadline: string | null;
  status: keyof typeof orderStatuses;
  publishedAt: string | null;
  version: number;
}
