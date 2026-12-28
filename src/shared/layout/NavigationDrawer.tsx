import React from 'react';
import {
  Bell,
  Boxes,
  Building2,
  ClipboardList,
  FileCheck2,
  KeyRound,
  LayoutDashboard,
  MapPin,
  Package,
  PackageCheck,
  QrCode,
  Route,
  ScrollText,
  ShieldAlert,
  ShieldCheck,
  Sprout,
  Truck,
  Users,
} from 'lucide-react';
import { useLocation, useNavigate } from 'react-router-dom';
import { ShowForBundle, ShowForSystemAdmin } from '@core/guards/Guards';
import type { WorkspaceSummary } from '@core/auth/auth.types';
import type { UUID } from '@shared/types/common';

interface NavigationDrawerProps {
  activeWorkspace: WorkspaceSummary | null;
  activeWorkspaceId: UUID | null;
  onNavigate?: () => void;
}

interface NavItemProps {
  icon: React.ElementType;
  label: string;
  path: string;
  current: string;
  onNavigate?: () => void;
}

function NavItem({ icon: Icon, label, path, current, onNavigate }: NavItemProps) {
  const navigate = useNavigate();
  const isActive = current === path || current.startsWith(`${path}/`);

  return (
    <button
      type="button"
      onClick={() => {
        navigate(path);
        onNavigate?.();
      }}
      className={`w-full flex items-center gap-2.5 py-2 px-3 rounded-lg text-sm transition-all text-left ${
        isActive
          ? 'text-on-surface font-bold bg-surface border-l-2 border-primary'
          : 'text-on-surface-variant hover:bg-surface/80 hover:text-on-surface'
      }`}
    >
      <Icon size={16} className={isActive ? 'text-primary shrink-0' : 'shrink-0'} />
      <span className="truncate">{label}</span>
    </button>
  );
}

function SectionLabel({ children }: { children: React.ReactNode }) {
  return (
    <p className="text-[11px] font-bold uppercase tracking-wider text-on-surface-variant/60 px-3 pt-3 pb-1">
      {children}
    </p>
  );
}

export function NavigationDrawer({
  activeWorkspace,
  activeWorkspaceId,
  onNavigate,
}: NavigationDrawerProps) {
  const location = useLocation();
  const isHome = location.pathname.startsWith('/home');
  const isAdmin = location.pathname.startsWith('/admin');

  return (
    <div className="flex flex-col h-full bg-white p-3">
      <div className="mb-3 px-2">
        <p className="text-on-surface-variant/70 text-[11px] font-bold uppercase tracking-widest">
          {isAdmin ? 'System Admin' : isHome ? 'Công ty' : 'Workspace'}
        </p>
        {!isHome && !isAdmin && activeWorkspace && (
          <div className="flex items-center gap-1.5 mt-1">
            <span className="w-2 h-2 rounded-full bg-primary shrink-0" />
            <span className="text-on-surface font-bold text-sm truncate">
              {activeWorkspace.name}
            </span>
          </div>
        )}
      </div>

      <div className="flex-1 overflow-y-auto no-scrollbar flex flex-col gap-0.5">
        {isAdmin ? (
          <ShowForSystemAdmin>
            <NavItem
              path="/admin/companies"
              label="Công ty & Người dùng"
              icon={ShieldAlert}
              current={location.pathname}
              onNavigate={onNavigate}
            />
            <NavItem
              path="/admin/audit-logs"
              label="Audit Logs toàn hệ thống"
              icon={ScrollText}
              current={location.pathname}
              onNavigate={onNavigate}
            />
            <NavItem
              path="/admin/dlt"
              label="Dead-Letter Replay"
              icon={Route}
              current={location.pathname}
              onNavigate={onNavigate}
            />
          </ShowForSystemAdmin>
        ) : isHome ? (
          <>
            <NavItem
              path="/home/dashboard"
              label="Tổng quan"
              icon={LayoutDashboard}
              current={location.pathname}
              onNavigate={onNavigate}
            />
            <NavItem
              path="/home/company"
              label="Hồ sơ & Bundles"
              icon={Building2}
              current={location.pathname}
              onNavigate={onNavigate}
            />
            <NavItem
              path="/home/members"
              label="Nhân sự & Phân quyền"
              icon={Users}
              current={location.pathname}
              onNavigate={onNavigate}
            />
            <NavItem
              path="/home/workspaces"
              label="Danh sách Workspace"
              icon={KeyRound}
              current={location.pathname}
              onNavigate={onNavigate}
            />
            <NavItem
              path="/home/locations"
              label="Địa điểm / Kho bãi"
              icon={MapPin}
              current={location.pathname}
              onNavigate={onNavigate}
            />
            <NavItem
              path="/home/certifications"
              label="Chứng nhận & AI PDF"
              icon={ShieldCheck}
              current={location.pathname}
              onNavigate={onNavigate}
            />
            <NavItem
              path="/home/notifications"
              label="Thông báo"
              icon={Bell}
              current={location.pathname}
              onNavigate={onNavigate}
            />

            <ShowForBundle bundles={['SUPPLY']}>
              <SectionLabel>Sản xuất (Supply)</SectionLabel>
              <NavItem
                path="/home/supplier/products"
                label="Sản phẩm nhà cung cấp"
                icon={Package}
                current={location.pathname}
                onNavigate={onNavigate}
              />
              <NavItem
                path="/home/supplier/production"
                label="Chu kỳ & Nhật ký SX"
                icon={Sprout}
                current={location.pathname}
                onNavigate={onNavigate}
              />
              <NavItem
                path="/home/supplier/batches"
                label="Chuẩn bị lô hàng"
                icon={Boxes}
                current={location.pathname}
                onNavigate={onNavigate}
              />
            </ShowForBundle>

            <ShowForBundle bundles={['SUPPLY', 'TRANSPORT', 'DISTRIBUTION']}>
              <SectionLabel>Vận chuyển (Logistics)</SectionLabel>
              <NavItem
                path="/home/transport/trips"
                label="Chuyến xe & Live GPS"
                icon={Route}
                current={location.pathname}
                onNavigate={onNavigate}
              />
            </ShowForBundle>

            <ShowForBundle bundles={['TRANSPORT']}>
              <NavItem
                path="/home/transport/vehicles"
                label="Đội xe vận tải"
                icon={Truck}
                current={location.pathname}
                onNavigate={onNavigate}
              />
              <NavItem
                path="/home/transport/market"
                label="Sàn đấu thầu vận tải"
                icon={FileCheck2}
                current={location.pathname}
                onNavigate={onNavigate}
              />
            </ShowForBundle>
          </>
        ) : activeWorkspaceId ? (
          <>
            <NavItem
              path={`/workspaces/${activeWorkspaceId}/overview`}
              label="Thông tin & Đối tác"
              icon={Building2}
              current={location.pathname}
              onNavigate={onNavigate}
            />
            <NavItem
              path={`/workspaces/${activeWorkspaceId}/products`}
              label="Sản phẩm & Mapping"
              icon={Package}
              current={location.pathname}
              onNavigate={onNavigate}
            />
            <NavItem
              path={`/workspaces/${activeWorkspaceId}/orders`}
              label="Đơn cung cấp & Đấu thầu"
              icon={ClipboardList}
              current={location.pathname}
              onNavigate={onNavigate}
            />
            <NavItem
              path={`/workspaces/${activeWorkspaceId}/receiving`}
              label="Nhận hàng & POD"
              icon={PackageCheck}
              current={location.pathname}
              onNavigate={onNavigate}
            />
            <NavItem
              path={`/workspaces/${activeWorkspaceId}/trace`}
              label="Công bố QR truy xuất"
              icon={QrCode}
              current={location.pathname}
              onNavigate={onNavigate}
            />
          </>
        ) : null}
      </div>
    </div>
  );
}
