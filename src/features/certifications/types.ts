export const certificateStatuses = {
  DRAFT: 'Bản nháp',
  SUBMITTED: 'Chờ duyệt',
  APPROVED: 'Đã duyệt',
  REJECTED: 'Đã từ chối',
  REVOKED: 'Đã thu hồi',
} as const;

export interface CertificateInput {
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
  status: 'ACTIVE' | 'REVOKED';
  latestRevision: CertificateRevision;
  publishedRevision: CertificateRevision | null;
  currentlyValid: boolean;
  revokedAt: string | null;
  revocationReason: string | null;
}
