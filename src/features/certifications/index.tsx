import { FeaturePlaceholder } from '@shared/components/FeaturePlaceholder';

export function CertificationsPage() {
  return (
    <FeaturePlaceholder
      title="Chứng nhận & Trích xuất AI PDF"
      description="Upload PDF trực tiếp lên MinIO/S3 (3 bước presign → PUT → verify), kích hoạt AI Anthropic trích xuất và nhận kết quả realtime qua WebSocket."
      sprint="FE Sprint 2"
      featurePath="src/features/certifications/"
      endpoints={[
        'POST /api/v1/companies/{companyId}/files/presign-upload & /{fileId}/verify',
        'POST /api/v1/companies/{companyId}/certificate-extract-jobs',
        'GET /api/v1/companies/{companyId}/certificate-extract-jobs/{jobId}',
        'GET/POST /api/v1/companies/{companyId}/certificates',
        'POST /api/v1/companies/{companyId}/certificates/{certId}/revoke',
      ]}
    />
  );
}
