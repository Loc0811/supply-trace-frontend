import { FeaturePlaceholder } from '@shared/components/FeaturePlaceholder';

export function ProductionPage() {
  return (
    <FeaturePlaceholder
      title="Chu kỳ Sản xuất & Nhật ký động"
      description="Quản lý Activity Type version (schema động 5 kiểu + cờ publicTrace), chu kỳ sản xuất và nhật ký sản xuất kèm quy trình duyệt."
      sprint="FE Sprint 2"
      featurePath="src/features/production/"
      endpoints={[
        'GET/POST /api/v1/companies/{companyId}/activity-types',
        'GET/POST /api/v1/companies/{companyId}/production-cycles',
        'GET/POST /api/v1/companies/{companyId}/production-cycles/{cycleId}/journals',
        'POST /api/v1/companies/{companyId}/journals/{journalId}/revisions/{revisionId}/approve',
      ]}
    />
  );
}
