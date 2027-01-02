import { useEffect, useId, useState, type ElementType, type ReactNode } from 'react';
import { Box, Building2, CalendarDays, ChevronDown, LayoutDashboard, ShieldCheck, Truck } from 'lucide-react';
import { Link, NavLink, useLocation } from 'react-router-dom';
import { useAuthStore } from '@core/auth/auth.store';
import type { WorkspaceSummary } from '@core/auth/auth.types';
import type { UUID } from '@shared/types/common';
import { WorkspaceSwitcher } from './WorkspaceSwitcher';

interface NavigationDrawerProps {
  activeWorkspace: WorkspaceSummary | null;
  activeWorkspaceId: UUID | null;
  companyName: string;
  onNavigate?: () => void;
}

function MenuLink({ to, children, onNavigate }: { to: string; children: ReactNode; onNavigate?: () => void }) {
  return <NavLink to={to} end={to === '/home/company'} onClick={onNavigate} className={({ isActive }) => [
    'flex min-h-[38px] items-center rounded-[5px] px-3 text-sm leading-5 transition-colors',
    isActive ? 'bg-primary-container font-bold text-on-surface' : 'text-sidebar-text hover:bg-sidebar-hover',
  ].join(' ')}>{children}</NavLink>;
}

function MenuGroup({ label, icon: Icon, active, open, onToggle, children }: {
  label: string; icon: ElementType; active: boolean; open: boolean; onToggle: () => void; children: ReactNode;
}) {
  const id = useId();
  return <div>
    <button type="button" aria-expanded={open} aria-controls={id} onClick={onToggle}
      className={`flex min-h-11 w-full items-center rounded-[5px] px-3 text-left text-sm transition-colors hover:bg-sidebar-hover ${active ? 'font-bold text-primary' : 'text-sidebar-text'}`}>
      <Icon size={20} strokeWidth={1.6} className="mr-3 shrink-0" aria-hidden="true" />
      <span className="min-w-0 flex-1 whitespace-nowrap">{label}</span>
      <ChevronDown size={12} aria-hidden="true" className={`ml-1.5 shrink-0 transition-transform ${open ? '' : '-rotate-90'}`} />
    </button>
    <div id={id} hidden={!open}>
      <div className="mb-1 ml-6 mt-1.5 flex flex-col gap-0.5 border-l border-sidebar-border pl-[11px]">{children}</div>
    </div>
  </div>;
}

export function NavigationDrawer({ activeWorkspace, activeWorkspaceId, companyName, onNavigate }: NavigationDrawerProps) {
  const { pathname } = useLocation();
  const actor = useAuthStore((state) => state.actor);
  const hasCompany = Boolean(actor?.company);
  const findCompanyPath = hasCompany ? '/home/company/find' : '/onboarding/company';
  const supply = actor?.bundles.includes('SUPPLY');
  const transport = actor?.bundles.includes('TRANSPORT');
  const hasCompanyPerm = (code: string) => Boolean(actor?.companyPermissions?.includes(code));
  const hasAnyCompanyPerm = (codes: string[]) => codes.some(hasCompanyPerm);
  const hasWsPerm = (code: string) => Boolean(activeWorkspace?.permissions?.includes(code));
  const hasAnyWsPerm = (codes: string[]) => codes.some(hasWsPerm);
  const canViewTrips = hasAnyCompanyPerm(['COMPANY:supply_trip.manage', 'COMPANY:pickup_trip.manage', 'COMPANY:transport.dispatch', 'COMPANY:transport.bid', 'COMPANY:transport.drive']);
  const canViewVehicles = Boolean(transport && hasAnyCompanyPerm(['COMPANY:vehicle.manage', 'COMPANY:transport.dispatch']));
  const canBidMarket = Boolean(transport && hasCompanyPerm('COMPANY:transport.bid'));
  const admin = actor?.systemRoles.includes('SYSTEM_ADMIN');
  const activeGroup = pathname.startsWith('/onboarding/company') ? 'company' : pathname.startsWith('/admin') ? 'admin'
    : pathname.startsWith('/workspaces/') || pathname.startsWith('/home/workspaces') ? 'workspace'
    : pathname === '/home/transport/market' ? 'market'
    : pathname.startsWith('/home/') && !['/home/dashboard', '/home/notifications'].includes(pathname) ? 'company' : null;
  const [expanded, setExpanded] = useState<string | null>(activeGroup);
  useEffect(() => { setExpanded(activeGroup); }, [activeGroup, pathname]);
  const toggle = (group: string) => setExpanded((current) => current === group ? null : group);
  const workspaceBase = activeWorkspaceId ? `/workspaces/${activeWorkspaceId}` : null;

  return <div className="flex h-full min-h-0 flex-col bg-inverse-surface font-inter text-sidebar-text">
    <Link to={hasCompany ? '/home/dashboard' : admin ? '/admin/companies' : '/onboarding/company'} onClick={onNavigate} className="flex h-20 shrink-0 items-center gap-[18px] px-6 text-[21px] font-bold leading-[25px] text-white">
      <Box size={22} strokeWidth={1.8} className="shrink-0 text-primary" aria-hidden="true" />Supply Trace
    </Link>

    {hasCompany ? <WorkspaceSwitcher activeWorkspace={activeWorkspace} companyName={companyName} onNavigate={onNavigate} />
      : <div className="mx-4 mb-[18px] mt-[11px] min-h-[65px] shrink-0 rounded-[5px] bg-sidebar-hover px-[13px] py-2.5">
        <p className="text-[15px] font-bold leading-[18px] text-white">{admin ? 'Quản trị hệ thống' : 'Chưa có công ty'}</p>
        <p className="mt-2 text-xs text-sidebar-muted">{admin ? 'Tài khoản quản trị' : 'Tài khoản cá nhân'}</p>
      </div>}

    <p className="mb-3.5 shrink-0 px-[25px] text-[11px] font-bold leading-[13px] text-sidebar-muted">ĐIỀU HƯỚNG</p>
    <div className="custom-scrollbar min-h-0 flex-1 overflow-y-auto px-3.5">
      <div className="flex flex-col gap-1 pb-4">
        {hasCompany ? <NavLink to="/home/dashboard" onClick={onNavigate} className={({ isActive }) => `flex min-h-11 items-center gap-3 rounded-[5px] px-3 text-sm ${isActive ? 'bg-sidebar-active font-bold text-primary' : 'text-sidebar-text hover:bg-sidebar-hover'}`}>
          <LayoutDashboard size={20} strokeWidth={1.6} aria-hidden="true" />Tổng quan
        </NavLink> : <button type="button" disabled className="flex min-h-11 items-center gap-3 px-3 text-left text-sm text-sidebar-muted disabled:cursor-not-allowed"><LayoutDashboard size={20} strokeWidth={1.6} aria-hidden="true" />Tổng quan</button>}
        <MenuGroup label="Công ty" icon={Building2} active={activeGroup === 'company'} open={expanded === 'company'} onToggle={() => toggle('company')}>
          <MenuLink to={findCompanyPath} onNavigate={onNavigate}>Tìm công ty</MenuLink>
          {hasCompany && <>
          <MenuLink to="/home/company" onNavigate={onNavigate}>Quản lý chung</MenuLink>
          {supply && <>
            <MenuLink to="/home/supplier/products" onNavigate={onNavigate}>Sản phẩm cung cấp</MenuLink>
            <MenuLink to="/home/supplier/production" onNavigate={onNavigate}>Chu kỳ sản xuất</MenuLink>
            <MenuLink to="/home/supplier/activity-types" onNavigate={onNavigate}>Mẫu hoạt động</MenuLink>
          </>}
          <MenuLink to="/home/certifications" onNavigate={onNavigate}>Chứng nhận</MenuLink>
          <MenuLink to="/home/locations" onNavigate={onNavigate}>Địa điểm</MenuLink>
          {hasCompanyPerm('COMPANY:role.manage') && <MenuLink to="/home/members" onNavigate={onNavigate}>Vai trò công ty</MenuLink>}
          {hasCompanyPerm('COMPANY:audit.view') && <MenuLink to="/home/company/audit-logs" onNavigate={onNavigate}>Nhật ký công ty</MenuLink>}
          {canViewVehicles && <MenuLink to="/home/transport/vehicles" onNavigate={onNavigate}>Phương tiện</MenuLink>}
          {supply && <MenuLink to="/home/supplier/batches" onNavigate={onNavigate}>Lô cung cấp</MenuLink>}
          {canViewTrips && <MenuLink to="/home/transport/trips" onNavigate={onNavigate}>Chuyến công ty</MenuLink>}
          </>}
        </MenuGroup>
        {hasCompany ? <MenuGroup label="Không gian làm việc" icon={CalendarDays} active={activeGroup === 'workspace'} open={expanded === 'workspace'} onToggle={() => toggle('workspace')}>
          <MenuLink to="/home/workspaces" onNavigate={onNavigate}>Không gian của tôi</MenuLink>
          {workspaceBase && activeWorkspace && <>
            <MenuLink to={`${workspaceBase}/overview`} onNavigate={onNavigate}>Thông tin không gian</MenuLink>
            {hasCompanyPerm('COMPANY:workspace.join') && <MenuLink to={`${workspaceBase}/roles`} onNavigate={onNavigate}>Vai trò không gian</MenuLink>}
            {hasWsPerm('WORKSPACE:settings.manage') && <MenuLink to={`${workspaceBase}/permissions`} onNavigate={onNavigate}>Giới hạn quyền</MenuLink>}
            <MenuLink to={`${workspaceBase}/products`} onNavigate={onNavigate}>Sản phẩm</MenuLink>
            <MenuLink to={`${workspaceBase}/product-mappings`} onNavigate={onNavigate}>Liên kết sản phẩm</MenuLink>
            {hasAnyWsPerm(['WORKSPACE:order.manage', 'WORKSPACE:order.respond']) && <MenuLink to={`${workspaceBase}/orders`} onNavigate={onNavigate}>Đơn cung cấp</MenuLink>}
            {hasAnyWsPerm(['WORKSPACE:order.manage', 'WORKSPACE:delivery.view', 'WORKSPACE:receipt.confirm', 'WORKSPACE:trace.publish']) && <MenuLink to={`${workspaceBase}/batches`} onNavigate={onNavigate}>Lô hàng</MenuLink>}
            {hasAnyWsPerm(['WORKSPACE:delivery.view', 'WORKSPACE:receipt.confirm']) && <MenuLink to={`${workspaceBase}/trips`} onNavigate={onNavigate}>Chuyến giao hàng</MenuLink>}
            {hasAnyWsPerm(['WORKSPACE:receipt.confirm', 'WORKSPACE:inventory.view']) && <MenuLink to={`${workspaceBase}/receiving`} onNavigate={onNavigate}>Nhập kho</MenuLink>}
            {hasWsPerm('WORKSPACE:trace.publish') && <MenuLink to={`${workspaceBase}/trace`} onNavigate={onNavigate}>Truy xuất QR</MenuLink>}
          </>}
        </MenuGroup> : <>
          <button type="button" disabled className="flex min-h-11 items-center gap-3 px-3 text-left text-sm text-sidebar-muted disabled:cursor-not-allowed"><CalendarDays size={20} aria-hidden="true" />Không gian làm việc</button>
          <button type="button" disabled className="flex min-h-11 items-center gap-3 px-3 text-left text-sm text-sidebar-muted disabled:cursor-not-allowed"><Truck size={20} aria-hidden="true" />Thị trường vận tải</button>
        </>}
        {canBidMarket && <MenuGroup label="Thị trường vận tải" icon={Truck} active={activeGroup === 'market'} open={expanded === 'market'} onToggle={() => toggle('market')}>
          <MenuLink to="/home/transport/market" onNavigate={onNavigate}>Sàn & lời mời vận tải</MenuLink>
        </MenuGroup>}
        {admin && <MenuGroup label="Quản trị hệ thống" icon={ShieldCheck} active={activeGroup === 'admin'} open={expanded === 'admin'} onToggle={() => toggle('admin')}>
          <MenuLink to="/admin/companies" onNavigate={onNavigate}>Công ty và tài khoản</MenuLink>
          <MenuLink to="/admin/units" onNavigate={onNavigate}>Đơn vị tính</MenuLink>
          <MenuLink to="/admin/audit-logs" onNavigate={onNavigate}>Nhật ký hệ thống</MenuLink>
          <MenuLink to="/admin/dlt" onNavigate={onNavigate}>Xử lý sự kiện lỗi</MenuLink>
        </MenuGroup>}
      </div>
    </div>
    <p className="mx-[22px] shrink-0 border-t border-sidebar-border px-1 pb-4 pt-4 text-xs leading-[15px] text-sidebar-muted">Trợ giúp và hướng dẫn</p>
  </div>;
}
