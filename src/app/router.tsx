import { Navigate, Route, Routes } from 'react-router-dom';
import {
  AuthGuard,
  BundleGuard,
  CompanyGuard,
  SystemAdminGuard,
} from '@core/guards/Guards';
import { AppLayout } from '@shared/layout/AppLayout';
import { LoginPage, RegisterPage } from '@features/auth';
import {
  CompanyMembersRolesPage,
  CompanyOnboardingPage,
  CompanyProfilePage,
  DashboardPage,
} from '@features/company';
import { WorkspaceListPage, WorkspaceOverviewPage } from '@features/workspaces';
import {
  LocationsPage,
  SupplierProductsPage,
  WorkspaceProductsPage,
} from '@features/catalog';
import { ProductionPage } from '@features/production';
import { CertificationsPage } from '@features/certifications';
import { SupplyOrdersPage } from '@features/procurement';
import {
  SupplierBatchesPage,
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

export function AppRouter({ isBootstrapping }: { isBootstrapping: boolean }) {
  return (
    <Routes>
      {/* Public routes (no authentication required) */}
      <Route path="/" element={<Navigate to="/home/dashboard" replace />} />
      <Route path="/login" element={<LoginPage />} />
      <Route path="/register" element={<RegisterPage />} />
      <Route path="/trace/:token" element={<PublicTracePage />} />

      {/* Authenticated routes */}
      <Route element={<AuthGuard isLoading={isBootstrapping} redirectTo="/login" />}>
        {/* Onboarding when user does not belong to any ACTIVE company */}
        <Route path="/onboarding/company" element={<CompanyOnboardingPage />} />

        {/* Authenticated Workspace / Company App Shell */}
        <Route element={<CompanyGuard redirectTo="/onboarding/company" />}>
          <Route element={<AppLayout />}>
            {/* Company Home scope */}
            <Route path="/home">
              <Route index element={<Navigate to="dashboard" replace />} />
              <Route path="dashboard" element={<DashboardPage />} />
              <Route path="company" element={<CompanyProfilePage />} />
              <Route path="members" element={<CompanyMembersRolesPage />} />
              <Route path="workspaces" element={<WorkspaceListPage />} />
              <Route path="locations" element={<LocationsPage />} />
              <Route path="certifications" element={<CertificationsPage />} />
              <Route path="notifications" element={<NotificationsPage />} />

              {/* SUPPLY bundle */}
              <Route element={<BundleGuard requiredBundles={['SUPPLY']} />}>
                <Route path="supplier/products" element={<SupplierProductsPage />} />
                <Route path="supplier/production" element={<ProductionPage />} />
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
              <Route path="products" element={<WorkspaceProductsPage />} />
              <Route path="orders" element={<SupplyOrdersPage />} />
              <Route path="receiving" element={<ReceivingPage />} />
              <Route path="trace" element={<WorkspaceTracePublicationsPage />} />
            </Route>

            {/* System Admin scope (ready for BE Sprint 6) */}
            <Route element={<SystemAdminGuard />}>
              <Route path="/admin">
                <Route index element={<Navigate to="companies" replace />} />
                <Route path="companies" element={<AdminModerationPage />} />
                <Route path="audit-logs" element={<AdminAuditLogsPage />} />
                <Route path="dlt" element={<AdminDltPage />} />
              </Route>
            </Route>
          </Route>
        </Route>
      </Route>

      <Route path="*" element={<Navigate to="/home/dashboard" replace />} />
    </Routes>
  );
}
