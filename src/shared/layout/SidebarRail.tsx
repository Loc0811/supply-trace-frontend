import { Building2, Home, PlusCircle, ShieldAlert } from 'lucide-react';
import { useLocation, useNavigate } from 'react-router-dom';
import { ShowForBundle, ShowForSystemAdmin } from '@core/guards/Guards';
import type { WorkspaceSummary } from '@core/auth/auth.types';
import type { UUID } from '@shared/types/common';

interface SidebarRailProps {
  workspaces: WorkspaceSummary[];
  activeWorkspaceId: UUID | null;
}

export function SidebarRail({ workspaces, activeWorkspaceId }: SidebarRailProps) {
  const navigate = useNavigate();
  const location = useLocation();
  const isHome = location.pathname.startsWith('/home');
  const isAdmin = location.pathname.startsWith('/admin');

  return (
    <aside className="hidden lg:flex w-14 border-r border-sidebar-border bg-inverse-surface flex-col items-center py-4 z-40 shrink-0 h-full">
      <div className="flex flex-col items-center w-full px-1.5 gap-2">
        <button
          type="button"
          onClick={() => navigate('/home/dashboard')}
          title="Công ty & Tổng quan"
          className={`w-9 h-9 flex items-center justify-center rounded-xl transition-all relative ${
            isHome
              ? 'bg-primary-container text-on-surface shadow-lg shadow-primary/25'
              : 'bg-white/5 text-white/50 hover:bg-white/10 hover:text-white'
          }`}
        >
          <Home size={18} />
          {isHome && (
            <span className="absolute -left-1.5 top-1/2 -translate-y-1/2 w-1 h-5 bg-primary rounded-r-full" />
          )}
        </button>

        <ShowForSystemAdmin>
          <button
            type="button"
            onClick={() => navigate('/admin/companies')}
            title="Quản trị hệ thống (SYSTEM_ADMIN)"
            className={`w-9 h-9 flex items-center justify-center rounded-xl transition-all relative ${
              isAdmin
                ? 'bg-primary-container text-on-surface shadow-lg shadow-amber-500/25'
                : 'bg-white/5 text-sidebar-muted hover:bg-white/10 hover:text-white'
            }`}
          >
            <ShieldAlert size={18} />
            {isAdmin && (
              <span className="absolute -left-1.5 top-1/2 -translate-y-1/2 w-1 h-5 bg-amber-400 rounded-r-full" />
            )}
          </button>
        </ShowForSystemAdmin>

        <div className="w-[75%] h-px bg-white/10 my-2" />
      </div>

      {/* Workspace Switcher Rail */}
      <div className="flex-1 w-full overflow-y-auto no-scrollbar flex flex-col items-center gap-2.5 px-1.5 py-1">
        {workspaces.map((ws) => {
          const isActive = activeWorkspaceId === ws.id && !isHome && !isAdmin;
          const initials = ws.name
            .split(/\s+/)
            .filter(Boolean)
            .slice(0, 2)
            .map((w) => w[0]?.toUpperCase())
            .join('');

          return (
            <button
              type="button"
              key={ws.id}
              onClick={() => navigate(`/workspaces/${ws.id}/overview`)}
              title={ws.name}
              className={`w-9 h-9 shrink-0 flex items-center justify-center rounded-xl text-xs font-bold transition-all relative ${
                isActive
                  ? 'bg-primary-container text-on-surface shadow-lg shadow-primary/25 scale-105'
                  : 'bg-white/8 text-white/70 hover:bg-white/15 hover:text-white'
              }`}
            >
              {initials || <Building2 size={16} />}
              {isActive && (
                <span className="absolute -left-1.5 top-1/2 -translate-y-1/2 w-1 h-5 bg-primary rounded-r-full" />
              )}
            </button>
          );
        })}
      </div>

      <div className="flex flex-col items-center w-full px-1.5 pt-2">
        <div className="w-[75%] h-px bg-white/10 mb-3" />
        <ShowForBundle bundles={['DISTRIBUTION']}>
          <button
            type="button"
            onClick={() => navigate('/home/workspaces')}
            title="Quản lý / Tạo Workspace"
            className="w-9 h-9 flex items-center justify-center bg-primary-container text-on-surface rounded-full shadow-lg shadow-primary/25 hover:scale-105 transition-transform"
          >
            <PlusCircle size={19} />
          </button>
        </ShowForBundle>
      </div>
    </aside>
  );
}
