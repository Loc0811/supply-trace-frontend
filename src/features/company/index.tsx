import { FeaturePlaceholder } from '@shared/components/FeaturePlaceholder';
export { CompanyOnboardingPage } from './pages/CompanyOnboardingPage';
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
// Both navigation entries open the management screen from Figma 03B.01.
export { CompanyProfilePage, CompanyProfilePage as CompanyMembersRolesPage } from './pages/CompanyProfilePage';
