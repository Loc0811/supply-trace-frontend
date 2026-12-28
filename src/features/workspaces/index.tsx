import { FeaturePlaceholder } from '@shared/components/FeaturePlaceholder';

export function WorkspaceListPage() {
  return (
    <FeaturePlaceholder
      title="Danh sách Workspace"
      description="Xem các Workspace đang tham gia, tạo Workspace mới (bundle DISTRIBUTION) hoặc xin gia nhập Workspace đối tác."
      sprint="FE Sprint 1"
      featurePath="src/features/workspaces/"
      endpoints={[
        'GET /api/v1/workspaces',
        'POST /api/v1/workspaces',
        'POST /api/v1/workspaces/{workspaceId}/join-requests',
      ]}
    />
  );
}

export function WorkspaceOverviewPage() {
  return (
    <FeaturePlaceholder
      title="Thông tin Workspace, Đối tác & Ceiling Quyền"
      description="Quản lý thông tin Workspace, duyệt công ty tham gia, thiết lập trần quyền (ceiling) và phân quyền nhân sự Workspace."
      sprint="FE Sprint 1"
      featurePath="src/features/workspaces/"
      endpoints={[
        'GET/PATCH /api/v1/workspaces/{workspaceId}',
        'GET /api/v1/workspaces/{workspaceId}/companies',
        'PUT /api/v1/workspaces/{workspaceId}/companies/{participationId}/permissions',
        'GET/POST /api/v1/workspaces/{workspaceId}/roles',
      ]}
    />
  );
}
