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
  SUPPLIER_ARRANGED: 'Nhà cung cấp lo vận chuyển',
  BUYER_PICKUP: 'Bên mua lo vận chuyển',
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

export type OrderDraft = Pick<SupplyOrder, 'workspaceProductId' | 'selectionMethod' | 'shippingResponsibility'
  | 'requestedQuantity' | 'bidDeadline' | 'deliveryDeadline'>;

export type OrderAction =
  | { action: 'create'; payload: OrderDraft; attemptKey: string }
  | { action: 'update'; id: string; payload: OrderDraft }
  | { action: 'switch-to-bidding'; id: string; payload: { bidDeadline: string; deliveryDeadline: string | null } }
  | { action: 'publish' | 'cancel'; id: string };

export interface SupplyInvitation {
  id: string;
  orderId: string;
  supplierCompanyId: string;
  supplierProductId: string;
  offeredUnitPrice: number;
  status: 'PENDING' | 'ACCEPTED' | 'REJECTED' | 'CANCELLED' | 'EXPIRED';
  expiresAt: string;
  respondedAt: string | null;
}

export interface SupplyAward {
  id: string;
  orderId: string;
  supplierCompanyId: string;
  supplierProductId: string;
  invitationId: string | null;
  bidId: string | null;
  bidRevisionId: string | null;
  unitPrice: number;
  status: string;
  selectedBy: string;
  selectedAt: string;
  batchId: string;
  revokedBy: string | null;
  revokedAt: string | null;
  revocationReason: string | null;
}

export interface SupplyCandidate {
  id: string;
  supplierCompanyId: string;
  supplierCompanyName: string;
  supplierProductId: string;
  supplierProductCode: string;
  supplierProductName: string;
  supplierProductStatus: string;
  workspaceProductId: string | null;
  workspaceProductStatus: string | null;
  status: string;
}

export interface InvitationInput {
  supplierCompanyId: string;
  supplierProductId: string;
  offeredUnitPrice: number;
  expiresAt: string;
}

export type InvitationAction =
  | { action: 'invite'; payload: InvitationInput; attemptKey: string }
  | { action: 'accept'; id: string; attemptKey: string }
  | { action: 'cancel' | 'reject'; id: string };

export interface SupplyBidRevision {
  id: string;
  revisionNumber: number;
  unitPrice: number | null;
  current: boolean;
  submittedBy: string;
  submittedAt: string;
}

export interface SupplyBid {
  id: string;
  supplierCompanyId: string;
  supplierProductId: string;
  status: string;
  revisions: SupplyBidRevision[];
}

export type BidAction =
  | { action: 'submit'; payload: { supplierProductId: string; unitPrice: number } }
  | { action: 'withdraw' | 'close-bidding' }
  | { action: 'reopen-bidding'; payload: { bidDeadline: string; deliveryDeadline?: string } };

export interface RevokeSupplyAward {
  reason: string;
  reopenMode: 'OPEN_DIRECT' | 'OPEN_FOR_BIDDING' | 'BIDDING_CLOSED';
  newBidDeadline?: string;
  newDeliveryDeadline?: string;
}

export type AwardAction =
  | { action: 'award'; payload: { bidId: string }; attemptKey: string }
  | { action: 'revoke'; id: string; payload: RevokeSupplyAward; attemptKey: string };
