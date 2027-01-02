import { Navigate, Route, Routes, useLocation } from 'react-router-dom';
import {
  AuthGuard,
  BundleGuard,
  CompanyGuard,
  SystemAdminGuard,
  GuestGuard,
  OnboardingGuard,
} from '@core/guards/Guards';
import { AppLayout } from '@shared/layout/AppLayout';
import { ChangePasswordPage, LoginPage, PasswordResetPage, ProfilePage, RegisterPage, VerifyEmailPage } from '@features/auth';
import {
  CompanyRolesPage,
  CompanyOnboardingPage,
  CompanyProfilePage,
  DashboardPage,
} from '@features/company';
import { WorkspaceCeilingPage, WorkspaceFindPage, WorkspaceListPage, WorkspaceOverviewPage, WorkspaceRolesPage } from '@features/workspaces';
import {
  LocationsPage,
  SupplierProductsPage,
  WorkspaceProductsPage,
  ProductMappingsPage,
} from '@features/catalog';
import { ProductionPage } from '@features/production';
import { CertificationsPage } from '@features/certifications';
import { SupplyOrdersPage } from '@features/procurement';
import {
  SupplierBatchesPage,
  WorkspaceBatchesPage,
  WorkspaceTracePublicationsPage,
} from '@features/batches';
import {
  TransportMarketPage,
  TripsPage,
  VehiclesPage,
} from '@features/transport';
import { ReceivingPage } from '@features/receiving';
import { NotificationsPage } from '@features/notifications';
import { PublicTracePage } from '@features/trace';
import {
  AdminAuditLogsPage,
  AdminDltPage,
  AdminModerationPage,
} from '@features/admin';
import { LoadingSpinner } from '@shared/components/LoadingSpinner';
import { Outlet } from 'react-router-dom';

function WorkspacePartnersRedirect() {
  const { search, hash } = useLocation();
  return <Navigate to={{ pathname: '../overview', search, hash }} replace />;
}

function SessionGate({ loading }: { loading: boolean }) {
  if (loading) return <LoadingSpinner fullScreen label="Đang tải phiên làm việc..." />;
  return <Outlet />;
}

export function AppRouter({ isBootstrapping }: { isBootstrapping: boolean }) {
  return (
    <Routes>
      {/* Public routes (no authentication required) */}
      <Route path="/" element={<Navigate to="/home/dashboard" replace />} />
      <Route path="/trace/:token" element={<PublicTracePage />} />
      <Route path="/forgot-password" element={<PasswordResetPage />} />
      <Route path="/reset-password" element={<PasswordResetPage confirm />} />
      <Route path="/verify-email" element={<VerifyEmailPage />} />
      <Route element={<SessionGate loading={isBootstrapping} />}>
      <Route element={<GuestGuard />}>
        <Route path="/login" element={<LoginPage />} />
        <Route path="/register" element={<RegisterPage />} />
      </Route>

      {/* Authenticated routes */}
      <Route element={<AuthGuard isLoading={isBootstrapping} redirectTo="/login" />}>
        <Route path="/account/verify-email" element={<VerifyEmailPage request />} />
        <Route path="/account/change-password" element={<ChangePasswordPage />} />
        <Route element={<AppLayout />}>
          <Route path="/account/profile" element={<ProfilePage />} />
        </Route>
        {/* Onboarding when user does not belong to any ACTIVE company */}
        <Route element={<OnboardingGuard />}>
          <Route element={<AppLayout />}>
            <Route path="/onboarding/company" element={<CompanyOnboardingPage />} />
          </Route>
        </Route>

        <Route element={<SystemAdminGuard />}>
          <Route element={<AppLayout />}>
            <Route path="/admin">
              <Route index element={<Navigate to="companies" replace />} />
              <Route path="companies" element={<AdminModerationPage />} />
              <Route path="units" element={<AdminModerationPage units />} />
              <Route path="audit-logs" element={<AdminAuditLogsPage />} />
              <Route path="dlt" element={<AdminDltPage />} />
            </Route>
          </Route>
        </Route>

        {/* Authenticated Workspace / Company App Shell */}
        <Route element={<CompanyGuard redirectTo="/onboarding/company" />}>
          <Route element={<AppLayout />}>
            {/* Company Home scope */}
            <Route path="/home">
              <Route index element={<Navigate to="dashboard" replace />} />
              <Route path="dashboard" element={<DashboardPage />} />
              <Route path="company" element={<CompanyProfilePage />} />
              <Route path="company/audit-logs" element={<AdminAuditLogsPage companyScope />} />
              <Route path="company/find" element={<CompanyOnboardingPage />} />
              <Route path="members" element={<CompanyRolesPage />} />
              <Route path="workspaces" element={<WorkspaceListPage />} />
              <Route path="workspaces/find" element={<WorkspaceFindPage />} />
              <Route path="locations" element={<LocationsPage />} />
              <Route path="certifications" element={<CertificationsPage />} />
              <Route path="notifications" element={<NotificationsPage />} />

              {/* SUPPLY bundle */}
              <Route element={<BundleGuard requiredBundles={['SUPPLY']} />}>
                <Route path="supplier/products" element={<SupplierProductsPage />} />
                <Route path="supplier/production" element={<ProductionPage />} />
                <Route path="supplier/activity-types" element={<ProductionPage view="activity-types" />} />
                <Route path="supplier/batches" element={<SupplierBatchesPage />} />
              </Route>

              {/* Logistics (Supplier/Distributor organizing trips + Carrier) */}
              <Route
                element={<BundleGuard requiredBundles={['SUPPLY', 'TRANSPORT', 'DISTRIBUTION']} />}
              >
                <Route path="transport/trips" element={<TripsPage />} />
              </Route>

              {/* TRANSPORT bundle */}
              <Route element={<BundleGuard requiredBundles={['TRANSPORT']} />}>
                <Route path="transport/vehicles" element={<VehiclesPage />} />
                <Route path="transport/market" element={<TransportMarketPage />} />
              </Route>
            </Route>

            {/* Active Workspace scope (UUID) */}
            <Route path="/workspaces/:workspaceId">
              <Route index element={<Navigate to="overview" replace />} />
              <Route path="overview" element={<WorkspaceOverviewPage />} />
              <Route path="partners" element={<WorkspacePartnersRedirect />} />
              <Route path="roles" element={<WorkspaceRolesPage />} />
              <Route path="permissions" element={<WorkspaceCeilingPage />} />
              <Route path="products" element={<WorkspaceProductsPage />} />
              <Route path="product-mappings" element={<ProductMappingsPage />} />
              <Route path="orders" element={<SupplyOrdersPage />} />
              <Route path="batches" element={<WorkspaceBatchesPage />} />
              <Route path="trips" element={<TripsPage />} />
              <Route path="receiving" element={<ReceivingPage />} />
              <Route path="trace" element={<WorkspaceTracePublicationsPage />} />
            </Route>

          </Route>
        </Route>
      </Route>
      </Route>

      <Route path="*" element={<Navigate to="/home/dashboard" replace />} />
    </Routes>
  );
}
