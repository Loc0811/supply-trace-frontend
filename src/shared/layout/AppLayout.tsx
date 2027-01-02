import { useState } from 'react';
import { Navigate, Outlet, useLocation } from 'react-router-dom';
import { useAuthStore } from '@core/auth/auth.store';
import { useQuery } from '@tanstack/react-query';
import { apiClient } from '@core/api/client';
import { MobileDrawer } from './MobileDrawer';
import { Navbar } from './Navbar';
import { NavigationDrawer } from './NavigationDrawer';

export function AppLayout() {
  const location = useLocation();
  const actor = useAuthStore((s) => s.actor);
  const companyId = actor?.company?.companyId;
  const { data: company } = useQuery({
    queryKey: ['company', companyId],
    queryFn: async ({ signal }) => {
      const { data } = await apiClient.get<{ name: string }>(`/companies/${companyId}`, { signal });
      return data;
    },
    enabled: Boolean(companyId),
    staleTime: 60_000,
  });
  const companyName = companyId ? company?.name ?? 'Công ty của bạn' : 'Chưa có công ty';
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const workspaces = actor?.workspaces ?? [];
  const activeWorkspaceId = location.pathname.match(/^\/workspaces\/([^/]+)(?:\/|$)/)?.[1] ?? null;
  const activeWorkspace = workspaces.find((item) => item.id === activeWorkspaceId) ?? null;
  if (activeWorkspaceId && !activeWorkspace) return <Navigate to="/home/workspaces" replace />;
  return <div className="relative flex h-dvh w-full overflow-clip bg-surface">
    <a href="#main-content" className="sr-only z-50 focus:not-sr-only focus:fixed focus:bg-primary focus:p-3">Đến nội dung chính</a>
    <nav aria-label="Điều hướng chính" className="hidden w-[244px] shrink-0 overflow-hidden border-r border-sidebar-border bg-inverse-surface lg:block">
      <NavigationDrawer activeWorkspace={activeWorkspace} activeWorkspaceId={activeWorkspaceId} companyName={companyName} />
    </nav>
    <div className="flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden">
      <Navbar onOpenMobileMenu={() => setMobileMenuOpen(true)} mobileMenuOpen={mobileMenuOpen} />
      <main id="main-content" tabIndex={-1} className="custom-scrollbar relative min-h-0 min-w-0 flex-1 overflow-auto p-4 lg:p-8"><Outlet /></main>
    </div>
    <MobileDrawer isOpen={mobileMenuOpen} onClose={() => setMobileMenuOpen(false)} activeWorkspace={activeWorkspace} activeWorkspaceId={activeWorkspaceId} companyName={companyName} />
  </div>;
}
