import { FeaturePlaceholder } from '@shared/components/FeaturePlaceholder';
import { AuthSessionBar } from '@core/auth/AuthSessionBar';

export function CompanyOnboardingPage() {
  return (
    <div className="min-h-svh bg-surface">
      <AuthSessionBar />
      <div className="mx-auto max-w-4xl p-6">
      <FeaturePlaceholder
        title="Bắt đầu với Công ty"
        description="Tài khoản chưa thuộc công ty nào: tạo công ty mới hoặc gửi yêu cầu gia nhập công ty hiện có."
        sprint="FE Sprint 1"
        featurePath="src/features/company/"
        endpoints={[
          'POST /api/v1/companies',
          'POST /api/v1/companies/{companyId}/join-requests',
        ]}
      />
      </div>
    </div>
  );
}

export function DashboardPage() {
  return (
    <FeaturePlaceholder
      title="Tổng quan Công ty"
      description="Bảng điều khiển nhanh trạng thái Bundles, Workspaces đang tham gia và các tác vụ chờ xử lý."
      sprint="FE Sprint 1"
      featurePath="src/features/company/"
      endpoints={['GET /api/v1/auth/me', 'GET /api/v1/companies/{companyId}', 'GET /api/v1/workspaces']}
    />
  );
}

export function CompanyProfilePage() {
  return (
    <FeaturePlaceholder
      title="Hồ sơ Công ty & Bundles"
      description="Cập nhật tên/mã số thuế công ty (kích hoạt tự cập nhật Public QR 6.2), bật/tắt nhóm quyền SUPPLY / TRANSPORT / DISTRIBUTION."
      sprint="FE Sprint 1"
      featurePath="src/features/company/"
      endpoints={[
        'GET /api/v1/companies/{companyId}',
        'PATCH /api/v1/companies/{companyId}',
        'GET /api/v1/companies/{companyId}/bundles',
        'POST /api/v1/companies/{companyId}/bundles/{code}/enable|disable',
        'POST /api/v1/companies/{companyId}/ownership-transfers (chờ BE Sprint 6)',
      ]}
    />
  );
}

export function CompanyMembersRolesPage() {
  return (
    <FeaturePlaceholder
      title="Nhân sự & Phân quyền Công ty"
      description="Duyệt đơn gia nhập, đình chỉ/mở lại nhân sự, quản lý Role động và gán quyền từ danh mục /api/v1/access/permissions."
      sprint="FE Sprint 1"
      featurePath="src/features/company/"
      endpoints={[
        'GET /api/v1/access/permissions',
        'GET /api/v1/companies/{companyId}/members',
        'GET /api/v1/companies/{companyId}/join-requests',
        'POST /api/v1/companies/{companyId}/join-requests/{requestId}/approve|reject',
        'GET/POST /api/v1/companies/{companyId}/roles',
        'PUT /api/v1/companies/{companyId}/members/{membershipId}/roles',
      ]}
    />
  );
}
