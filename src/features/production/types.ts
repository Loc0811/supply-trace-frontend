export type ProductionType = 'CROP' | 'LIVESTOCK' | 'AQUACULTURE' | 'PACKAGING_BATCH';
export type CycleStatus = 'ACTIVE' | 'COMPLETED' | 'CANCELLED';

export interface ActivityType {
  id: string;
  code: string;
  name: string;
  status: 'ACTIVE' | 'INACTIVE';
}

export const activityFieldTypes = {
  string: 'Văn bản',
  number: 'Số',
  date: 'Ngày',
  boolean: 'Có / Không',
  enum: 'Danh sách lựa chọn',
} as const;

export interface ActivityField {
  key: string;
  label: string;
  type: keyof typeof activityFieldTypes;
  required: boolean;
  options?: string[];
  publicTrace?: boolean;
}

export interface ActivityTypeVersion {
  id: string;
  activityTypeId: string;
  versionNumber: number;
  fieldSchema: { fields: ActivityField[] };
  createdAt: string;
}

export const journalStatuses = {
  DRAFT: 'Bản nháp',
  SUBMITTED: 'Chờ duyệt',
  APPROVED: 'Đã duyệt',
  REJECTED: 'Đã trả lại',
} as const;

export type JournalData = Record<string, string | number | boolean | null>;

export interface JournalInput {
  activityTypeVersionId: string;
  occurredAt?: string;
  data: JournalData;
  status: 'DRAFT' | 'SUBMITTED';
  fileIds: string[];
  amendmentReason?: string;
}

export interface JournalRevision {
  id: string;
  revisionNumber: number;
  activityTypeVersionId: string;
  occurredAt: string;
  data: JournalData;
  status: keyof typeof journalStatuses;
  published: boolean;
  submittedBy: string;
  reviewedBy: string | null;
  reviewedAt: string | null;
  reviewNote: string | null;
  amendmentReason: string | null;
  fileIds: string[];
}

export interface JournalView {
  id: string;
  productionCycleId: string;
  latestRevision: JournalRevision;
  publishedRevision: JournalRevision | null;
}

export interface JournalTemplate {
  activity: ActivityType;
  version: ActivityTypeVersion;
}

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
