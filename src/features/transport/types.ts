export const vehicleStatuses = { ACTIVE: 'Hoạt động', INACTIVE: 'Ngừng hoạt động', MAINTENANCE: 'Bảo trì' } as const;

export interface VehicleView {
  id: string;
  companyId: string;
  plateNumber: string;
  capacityKg: number | null;
  status: keyof typeof vehicleStatuses;
  imageFileId?: string | null;
  imageUrl?: string | null;
}

export interface VehicleInput {
  plateNumber: string;
  capacityKg?: number;
  imageFileId?: string;
}

export type VehicleChange =
  | { id?: undefined; input: VehicleInput }
  | { id: string; input: Partial<VehicleInput> & { status?: VehicleView['status']; clearImage?: boolean } };

export type TripScope = { companyId: string } & ({ kind: 'ops' } | { kind: 'workspace'; workspaceId: string });
export const tripMethods = { INTERNAL: 'Tự vận chuyển', DIRECT: 'Mời nhà xe', BIDDING: 'Đấu thầu' } as const;
export const tripStatuses: Record<string, string> = {
  DRAFT: 'Bản nháp', MANIFEST_LOCKED: 'Đã khóa danh sách lô', OPEN_DIRECT: 'Chờ nhà xe phản hồi',
  OPEN_FOR_BIDDING: 'Đang mở thầu', BIDDING_CLOSED: 'Đã đóng thầu', CARRIER_ASSIGNED: 'Đã chọn nhà xe',
  IN_TRANSIT: 'Đang giao', COMPLETED: 'Hoàn tất', CANCELLED: 'Đã hủy',
};
export interface TripSummary {
  id: string; organizerCompanyId: string; pickupSupplierCompanyId: string; carrierCompanyId: string | null;
  code: string; selectionMethod: keyof typeof tripMethods | null; status: string; bidDeadline: string | null;
  createdAt: string; startedAt: string | null; completedAt: string | null;
}
export interface LocationSnapshot {
  id?: string; name?: string; address?: string; latitude?: number | null; longitude?: number | null;
}

export interface MarketLocation {
  province: string | null; address: string | null; latitude: number | null; longitude: number | null;
}
export interface MarketStop extends MarketLocation {
  sequenceNumber: number; transportWeightKg: number | null;
}
export interface MarketRoute {
  tripCode?: string | null; transportWeightKg?: number | null; estimatedDistanceKm?: number | null;
  pickup?: MarketLocation | null; stops?: MarketStop[] | null;
  pickupProvince?: string | null; destinationProvinces?: string[]; stopCount?: number;
}
export interface TransportInvitation extends MarketRoute {
  id: string; tripId: string; transporterCompanyId: string; transporterCompanyName?: string; offeredPrice: number;
  status: string; expiresAt: string; respondedAt: string | null;
}
export interface TransportMarketTrip extends MarketRoute {
  tripId: string; pickupProvince: string | null; destinationProvinces: string[];
  stopCount: number; transportWeightKg: number | null; bidDeadline: string;
}
export interface TransportBidRevision { id: string; revisionNumber: number; tripPrice: number; current: boolean; submittedAt: string }
export interface TransportBid { id: string; transporterCompanyId: string; transporterCompanyName?: string; status: string; revisions: TransportBidRevision[] }
export interface TransportAward {
  id: string; tripId: string; transporterCompanyId: string; transporterCompanyName?: string; tripPrice: number; status: string;
  selectedAt: string; revokedAt: string | null; revocationReason: string | null;
}
export interface TripAssignment { id: string; tripId: string; vehicleId: string; driverMembershipId: string; assignedAt: string; endedAt: string | null }
export interface GpsSample { sampleId: string; latitude: number; longitude: number; accuracyMeters: number; occurredAt: string }
export interface TripPosition extends GpsSample { tripId: string; areaCode?: string | null }
export interface TripLocationOption { id: string; name: string; address: string }
export interface TripPickupOption { companyId: string; companyName: string; locations: TripLocationOption[] }
export interface TripReadyBatchOption { id: string; code: string; productCode: string; productName: string; preparedQuantity: number; unitCode: string; shippingResponsibility: string }
export interface TripDeliveryOption { workspaceId: string; workspaceName: string; ownerCompanyId: string; ownerCompanyName: string; locations: TripLocationOption[]; readyBatches: TripReadyBatchOption[] }
export const invitationStatuses: Record<string, string> = {
  PENDING: 'Chờ phản hồi', ACCEPTED: 'Đã chấp nhận', REJECTED: 'Đã từ chối', CANCELLED: 'Đã hủy', EXPIRED: 'Hết hạn',
};
export interface TripStop {
  id: string; sequenceNumber: number; workspaceId: string; destinationSnapshot: LocationSnapshot;
  status: string; arrivedAt: string | null; completedAt: string | null;
}
export interface TripCargo {
  id: string; stopId: string; batchId: string; batchCode?: string; transportWeightKg: number; status: string;
}
export interface TripView extends Omit<TripSummary, 'createdAt'> {
  pickupSnapshot: LocationSnapshot; stops: TripStop[]; cargo: TripCargo[];
}
export interface TripEvent {
  id: string; tripId: string; eventType: string; stopId: string | null; areaId: string | null; areaName: string | null;
  latitude: number | null; longitude: number | null; occurredAt: string; recordedAt: string;
  sourceEventId: string | null; actorUserId: string | null; description: string | null;
}
export interface TripCreateInput {
  pickupSupplierCompanyId: string; pickupLocationId: string; selectionMethod?: keyof typeof tripMethods; bidDeadline?: string;
}
export interface TripCommand {
  id?: string; suffix?: string; method?: 'POST' | 'PUT' | 'DELETE'; payload?: unknown; attemptKey?: string; successMessage?: string;
}
