export type CertificateScope = 'SUPPLY' | 'TRANSPORT' | 'DISTRIBUTION';
export const certificateScopeLabels: Record<CertificateScope, string> = {
  SUPPLY: 'Cung cấp / Sản xuất', TRANSPORT: 'Vận chuyển', DISTRIBUTION: 'Phân phối',
};

export const certificateStatuses = {
  DRAFT: 'Bản nháp',
  SUBMITTED: 'Chờ duyệt',
  APPROVED: 'Đã duyệt',
  REJECTED: 'Đã từ chối',
  REVOKED: 'Đã thu hồi',
} as const;

export interface CertificateInput {
  scope: CertificateScope;
  number?: string;
  name: string;
  issuer: string;
  scopeDescription: string;
  validFrom: string;
  validUntil?: string;
  fileId: string;
  status: 'DRAFT' | 'SUBMITTED';
}

export interface CertificateRevision {
  id: string;
  revisionNumber: number;
  number: string | null;
  name: string;
  issuer: string;
  scopeDescription: string;
  validFrom: string;
  validUntil: string | null;
  fileId: string;
  reviewStatus: 'DRAFT' | 'SUBMITTED' | 'APPROVED' | 'REJECTED';
  published: boolean;
  submittedBy: string;
  reviewedBy: string | null;
  reviewedAt: string | null;
  reviewNote: string | null;
}

export interface CertificateView {
  id: string;
  scope: CertificateScope;
  status: 'ACTIVE' | 'REVOKED';
  latestRevision: CertificateRevision;
  publishedRevision: CertificateRevision | null;
  currentlyValid: boolean;
  revokedAt: string | null;
  revocationReason: string | null;
}

export type ExtractionResult = Pick<CertificateRevision, 'number' | 'name' | 'issuer' | 'scopeDescription' | 'validFrom' | 'validUntil'>;

export interface ExtractionJobView {
  jobId: string;
  fileId: string;
  status: 'QUEUED' | 'PROCESSING' | 'COMPLETED' | 'FAILED';
  result: ExtractionResult | null;
  errorCode: string | null;
  attemptCount: number;
  createdAt: string;
  completedAt: string | null;
}

export interface CertificatePdf {
  file: File | null;
  fileId: string | null;
  jobId?: string;
}
