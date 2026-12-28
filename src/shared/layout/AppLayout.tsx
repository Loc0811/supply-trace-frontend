import { useMemo, useState } from 'react';
import { Outlet, useLocation } from 'react-router-dom';
import { useAuthStore } from '@core/auth/auth.store';
import type { UUID } from '@shared/types/common';
import { MobileDrawer } from './MobileDrawer';
import { Navbar } from './Navbar';
import { NavigationDrawer } from './NavigationDrawer';
import { SidebarRail } from './SidebarRail';

const WORKSPACE_UUID_RE = /^\/workspaces\/([0-9a-fA-F-]{36})/;

export function AppLayout() {
  const location = useLocation();
  const actor = useAuthStore((s) => s.actor);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const workspaces = actor?.workspaces ?? [];

  const activeWorkspaceId = useMemo<UUID | null>(() => {
    const match = location.pathname.match(WORKSPACE_UUID_RE);
    return match ? match[1] : null;
  }, [location.pathname]);

  const activeWorkspace = useMemo(
    () => workspaces.find((w) => w.id === activeWorkspaceId) ?? null,
    [workspaces, activeWorkspaceId],
  );

  return (
    <div className="flex flex-col h-screen w-full overflow-hidden bg-surface">
      <Navbar onOpenMobileMenu={() => setMobileMenuOpen(true)} />

      <div className="flex-1 flex min-w-0 overflow-hidden relative">
        <SidebarRail workspaces={workspaces} activeWorkspaceId={activeWorkspaceId} />

        <nav className="hidden md:block w-56 shrink-0 border-r border-outline-variant/60 bg-white overflow-hidden">
          <NavigationDrawer
            activeWorkspace={activeWorkspace}
            activeWorkspaceId={activeWorkspaceId}
          />
        </nav>

        <MobileDrawer
          isOpen={mobileMenuOpen}
          onClose={() => setMobileMenuOpen(false)}
          activeWorkspace={activeWorkspace}
          activeWorkspaceId={activeWorkspaceId}
        />

        <main className="flex-1 overflow-y-auto custom-scrollbar p-4 md:p-6">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
