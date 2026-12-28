import { FeaturePlaceholder } from '@shared/components/FeaturePlaceholder';

export function AdminModerationPage() {
  return (
    <FeaturePlaceholder
      title="Quản trị Công ty & Tài khoản (SYSTEM_ADMIN)"
      description="Chỗ chờ nối BE Sprint 6 (S6-04): duyệt/tạm khóa công ty và tài khoản toàn hệ thống."
      sprint="BE Sprint 6 / FE Sprint 6"
      featurePath="src/features/admin/"
      endpoints={[
        'GET /api/v1/admin/companies',
        'POST /api/v1/admin/companies/{companyId}/suspend|reactivate',
        'POST /api/v1/admin/users/{userId}/suspend|reactivate',
      ]}
    />
  );
}

export function AdminAuditLogsPage() {
  return (
    <FeaturePlaceholder
      title="Audit Logs Toàn hệ thống"
      description="Chỗ chờ nối BE Sprint 6 (S6-04): tra cứu lịch sử thao tác theo công ty, workspace, thực thể và thời gian."
      sprint="BE Sprint 6 / FE Sprint 6"
      featurePath="src/features/admin/"
      endpoints={['GET /api/v1/admin/audit-logs']}
    />
  );
}

export function AdminDltPage() {
  return (
    <FeaturePlaceholder
      title="Dead-Letter Topic Inspector & Replay"
      description="Chỗ chờ nối BE Sprint 6 (S6-06): xem và phát lại có kiểm soát bản ghi lỗi từ domain.events.dlt / gps.telemetry.dlt / ai.extraction.dlt."
      sprint="BE Sprint 6 / FE Sprint 6"
      featurePath="src/features/admin/"
      endpoints={[
        'GET /api/v1/admin/dlt/{topic}',
        'POST /api/v1/admin/dlt/{topic}/replay',
      ]}
    />
  );
}
