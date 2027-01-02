import type { CertificateScope } from '@features/certifications';

export type TraceValue = string | number | boolean | null;
export interface TraceCertificate {
  scope?: CertificateScope | null;
  certificateId: string; companyId: string; name: string; number: string; issuer: string;
  scopeDescription: string | null; validFrom: string | null; validUntil: string | null;
  revokedAtPublication: boolean; revokedNow: boolean;
}
export interface PublicTraceView {
  token: string; revisionNumber: number; publishedAt: string;
  names: {
    supplierCompanyName: string | null; carrierCompanyName: string | null; distributorCompanyName: string | null;
    workspaceName: string | null; supplierProductName: string | null; workspaceProductName: string | null;
    hasProductImage?: boolean;
  };
  history: {
    schemaVersion: number; batchCode: string; supplierCompanyId: string; carrierCompanyId: string | null;
    distributorCompanyId: string; workspaceId: string; supplierProductId: string; workspaceProductId: string;
    product: { nameAtPublication: string; code: string; specification: Partial<Record<'grade' | 'variety' | 'origin' | 'packaging' | 'netWeight' | 'ingredients' | 'storageInstructions' | 'certificationStandard', TraceValue>>; unitCode: string | null; unitName: string | null };
    productionCycle: { name: string; productionType: string; startedOn: string | null; endedOn: string | null } | null;
    journals: { activityName: string; occurredAt: string; data: Record<string, TraceValue> }[];
    certificates: TraceCertificate[]; companyCertificates: TraceCertificate[];
    transportation: { eventType: string; areaNameSnapshot: string | null; occurredAt: string }[];
    receipt: { receivedAt: string; receivedQuantity: number; unitCode: string | null } | null;
  };
}
export type TraceSection = 'overview' | 'transportation' | 'certificates';
