import { useEffect, useRef, useState } from 'react';
import { Box, ChevronDown, Menu, ScanLine } from 'lucide-react';
import { Link, useLocation } from 'react-router-dom';
import { useAuthStore } from '@core/auth/auth.store';
import { useLogout } from '@core/auth/useLogout';
import { QrScanner } from '@features/trace';
import { NotificationBell } from '@features/notifications';

interface NavbarProps { onOpenMobileMenu: () => void; mobileMenuOpen: boolean }

export function Navbar({ onOpenMobileMenu, mobileMenuOpen }: NavbarProps) {
  const actor = useAuthStore((s) => s.actor);
  const hasCompany = Boolean(actor?.company);
  const admin = actor?.systemRoles.includes('SYSTEM_ADMIN');
  const { logout, isPending } = useLogout();
  const location = useLocation();
  const [menuOpen, setMenuOpen] = useState(false);
  const [scanning, setScanning] = useState(false);
  const dropdownRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  useEffect(() => { setMenuOpen(false); setScanning(false); }, [location.key]);
  useEffect(() => {
    if (!menuOpen) return;
    const outside = (event: PointerEvent) => {
      if (!dropdownRef.current?.contains(event.target as Node)) setMenuOpen(false);
    };
    const escape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') { setMenuOpen(false); triggerRef.current?.focus(); }
    };
    document.addEventListener('pointerdown', outside);
    document.addEventListener('keydown', escape);
    return () => { document.removeEventListener('pointerdown', outside); document.removeEventListener('keydown', escape); };
  }, [menuOpen]);
  const initials = actor?.user.fullName.split(/\s+/).filter(Boolean).slice(0, 2).map((name) => name[0]).join('').toUpperCase() || 'U';
  const workspaceId = location.pathname.match(/^\/workspaces\/([^/]+)/)?.[1];
  const workspace = actor?.workspaces.find((item) => item.id === workspaceId);
  const breadcrumb = location.pathname.startsWith('/onboarding/company') || location.pathname === '/home/company/find' ? 'Công ty / Tìm công ty'
    : location.pathname === '/home/company' ? 'Công ty / Quản lý chung'
    : location.pathname === '/home/company/audit-logs' ? 'Công ty / Nhật ký công ty'
    : location.pathname === '/admin/companies' ? 'Quản trị hệ thống / Công ty và tài khoản'
    : location.pathname === '/admin/units' ? 'Quản trị hệ thống / Đơn vị tính'
    : location.pathname === '/admin/audit-logs' ? 'Quản trị hệ thống / Nhật ký hệ thống'
    : location.pathname === '/admin/dlt' ? 'Quản trị hệ thống / Xử lý sự kiện lỗi'
    : location.pathname === '/home/members' ? 'Công ty / Vai trò công ty'
    : location.pathname === '/home/locations' ? 'Công ty / Địa điểm'
    : location.pathname === '/home/certifications' ? 'Công ty / Chứng nhận'
    : location.pathname === '/home/supplier/batches' ? 'Công ty / Lô cung cấp'
    : location.pathname === '/home/transport/vehicles' ? 'Công ty / Phương tiện'
    : location.pathname === '/home/transport/trips' ? 'Công ty / Chuyến công ty'
    : location.pathname === '/home/transport/market' ? 'Sàn & lời mời vận tải / ' + (new URLSearchParams(location.search).get('tab') === 'invitations' ? 'Lời mời trực tiếp' : 'Chuyến mở thầu')
    : location.pathname === '/home/supplier/products' ? 'Công ty / Sản phẩm cung cấp'
    : location.pathname === '/home/supplier/production' && new URLSearchParams(location.search).get('tab') === 'journals'
      ? 'Công ty / Chu kỳ sản xuất / Nhật ký'
    : location.pathname === '/home/supplier/production' ? 'Công ty / Chu kỳ sản xuất'
    : location.pathname === '/home/supplier/activity-types' ? 'Công ty / Mẫu hoạt động'
    : location.pathname === '/home/dashboard' ? 'Công ty / Tổng quan'
    : location.pathname === '/home/notifications' ? 'Thông báo'
    : location.pathname === '/home/workspaces/find' ? 'Không gian làm việc / Tìm không gian'
    : location.pathname === '/home/workspaces' ? 'Không gian làm việc / Không gian của tôi'
    : workspace && location.pathname.endsWith('/overview') ? `${workspace.name} / Thông tin không gian`
    : workspace && location.pathname.endsWith('/partners') ? `${workspace.name} / Đối tác và thành viên`
    : workspace && location.pathname.endsWith('/roles') ? `${workspace.name} / Vai trò không gian`
    : workspace && location.pathname.endsWith('/permissions') ? `${workspace.name} / Giới hạn quyền`
    : workspace && location.pathname.endsWith('/products') ? `${workspace.name} / Sản phẩm`
    : workspace && location.pathname.endsWith('/product-mappings') ? `${workspace.name} / Liên kết sản phẩm`
    : workspace && location.pathname.endsWith('/orders') ? `${workspace.name} / Đơn cung cấp`
    : workspace && location.pathname.endsWith('/batches') ? `${workspace.name} / Lô hàng`
    : workspace && location.pathname.endsWith('/trips') ? `${workspace.name} / Chuyến giao hàng`
    : workspace && location.pathname.endsWith('/receiving') ? `${workspace.name} / Nhập kho`
    : workspace && location.pathname.endsWith('/trace') ? `${workspace.name} / Truy xuất QR`
    : `${workspace?.name ?? (location.pathname.startsWith('/admin') ? 'Quản trị hệ thống' : 'Công ty')} / Supply Trace`;
  return <header className="relative z-40 flex h-[72px] shrink-0 items-center justify-between gap-2 border-b border-outline-variant bg-surface-container-low px-3 lg:px-8">
    <div className="flex min-w-0 items-center gap-3">
      <button type="button" onClick={onOpenMobileMenu} className="grid size-11 shrink-0 place-items-center rounded-md hover:bg-surface lg:hidden" aria-label="Mở menu" aria-expanded={mobileMenuOpen} aria-controls="mobile-navigation"><Menu size={22} /></button>
      <Link to={hasCompany ? '/home/dashboard' : admin ? '/admin/companies' : '/onboarding/company'} className="flex min-w-0 items-center gap-2 lg:hidden"><Box size={22} className="shrink-0 text-link" /><span className="truncate font-bold">Supply Trace</span></Link>
      <p className="hidden truncate text-sm text-on-surface-variant lg:block">{breadcrumb}</p>
    </div>
    <div className="flex shrink-0 items-center gap-1 sm:gap-4">
      <button type="button" onClick={() => setScanning(true)} className="grid size-11 place-items-center rounded-md hover:bg-surface" aria-label="Quét mã QR"><ScanLine size={20} /></button>
      {hasCompany && <NotificationBell />}
      <div className="relative" ref={dropdownRef}>
        <button ref={triggerRef} type="button" onClick={() => setMenuOpen((open) => !open)} aria-expanded={menuOpen} aria-controls="account-actions" aria-label="Tài khoản" className="flex min-h-11 items-center gap-3 rounded-md px-1 hover:bg-surface sm:px-2">
          <span className="grid size-9 place-items-center rounded-full bg-primary-container text-xs font-bold">{initials}</span>
          <span className="hidden max-w-40 truncate text-sm font-semibold sm:block">{actor?.user.fullName}</span><ChevronDown size={16} className="hidden sm:block" />
        </button>
        {menuOpen && <div id="account-actions" className="absolute right-0 mt-2 w-64 max-w-[calc(100vw-24px)] rounded-md border border-outline-variant bg-surface-container-low p-3 shadow-xl">
          <p className="truncate text-sm font-bold">{actor?.user.fullName}</p><p className="mb-3 truncate text-xs text-on-surface-variant">{actor?.user.email}</p>
          {actor?.user.emailVerifiedAt ? <p className="mb-2 text-xs text-on-surface-variant">Email đã xác minh</p>
            : <Link to="/account/verify-email" className="mb-2 block min-h-10 rounded-md px-2 py-2 text-sm font-semibold text-link hover:bg-surface">Xác minh email</Link>}
          <Link to="/account/change-password" className="mb-2 block min-h-10 rounded-md px-2 py-2 text-sm hover:bg-surface">Đổi mật khẩu</Link>
          <button type="button" disabled={isPending} onClick={() => void logout()} className="min-h-11 w-full rounded-md px-2 text-left text-sm text-error hover:bg-surface">Đăng xuất phiên này</button>
          <button type="button" disabled={isPending} onClick={() => void logout(true)} className="min-h-11 w-full rounded-md px-2 text-left text-sm hover:bg-surface">Đăng xuất mọi thiết bị</button>
        </div>}
      </div>
    </div>
    {scanning && <QrScanner onClose={() => setScanning(false)} />}
  </header>;
}
