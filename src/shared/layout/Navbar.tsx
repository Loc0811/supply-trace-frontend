import { useEffect, useRef, useState } from 'react';
import { Bell, LogOut, Menu, QrCode } from 'lucide-react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useNavigate } from 'react-router-dom';
import { apiClient } from '@core/api/client';
import { useAuthStore } from '@core/auth/auth.store';
import { NOTIFICATIONS_QUERY_KEY } from '@core/realtime/useRealtimeSync';
import { stompManager } from '@core/realtime/stompClient';
import type { PageResponse } from '@shared/types/common';

interface NavbarProps {
  onOpenMobileMenu: () => void;
}

export function Navbar({ onOpenMobileMenu }: NavbarProps) {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const actor = useAuthStore((s) => s.actor);
  const clearSession = useAuthStore((s) => s.clearSession);

  const [menuOpen, setMenuOpen] = useState(false);
  const dropdownRef = useRef<HTMLDivElement>(null);

  const { data: unread } = useQuery({
    queryKey: [...NOTIFICATIONS_QUERY_KEY, 'unread-count'],
    queryFn: async () => {
      const { data } = await apiClient.get<PageResponse<{ id: string }>>('/notifications', {
        params: { unreadOnly: true, page: 0, size: 1 },
      });
      return data.totalElements;
    },
    enabled: Boolean(actor),
    staleTime: 30_000,
  });

  useEffect(() => {
    const onOutsideClick = (event: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node)) {
        setMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', onOutsideClick);
    return () => document.removeEventListener('mousedown', onOutsideClick);
  }, []);

  const handleLogout = async (allDevices = false) => {
    setMenuOpen(false);
    try {
      await apiClient.post('/auth/logout', { allDevices });
    } catch {
      // Clear local session even if backend session already expired
    } finally {
      stompManager.disconnect();
      clearSession();
      queryClient.clear();
      navigate('/login', { replace: true });
    }
  };

  const initials =
    actor?.user.fullName
      ?.split(/\s+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((s) => s[0]?.toUpperCase())
      .join('') || 'U';

  return (
    <header className="h-14 flex items-center justify-between px-4 md:px-6 bg-white border-b border-outline-variant/60 shrink-0 z-50">
      <div className="flex items-center gap-3">
        <button
          type="button"
          onClick={onOpenMobileMenu}
          className="md:hidden p-2 -ml-2 text-on-surface-variant hover:text-primary transition-colors"
          aria-label="Mở menu"
        >
          <Menu size={22} />
        </button>

        <button
          type="button"
          onClick={() => navigate('/home/dashboard')}
          className="flex items-center gap-2"
        >
          <span className="w-7 h-7 rounded-lg bg-primary text-white flex items-center justify-center shadow-sm shadow-primary/30">
            <QrCode size={16} />
          </span>
          <span className="font-manrope font-extrabold text-inverse-surface text-lg tracking-tight">
            {import.meta.env.VITE_APP_NAME || 'SupplyTrace'}
          </span>
        </button>

        {actor && actor.bundles.length > 0 && (
          <div className="hidden lg:flex items-center gap-1.5 ml-3">
            {actor.bundles.map((b) => (
              <span
                key={b}
                className="px-2 py-0.5 rounded-md bg-primary-container text-primary text-[11px] font-bold tracking-wide"
              >
                {b}
              </span>
            ))}
          </div>
        )}
      </div>

      <div className="flex items-center gap-2">
        <button
          type="button"
          onClick={() => navigate('/home/notifications')}
          className="relative p-2 rounded-xl text-on-surface-variant hover:bg-surface hover:text-on-surface transition-colors"
          aria-label="Thông báo"
        >
          <Bell size={19} />
          {typeof unread === 'number' && unread > 0 && (
            <span className="absolute top-1 right-1 min-w-[16px] h-4 px-1 rounded-full bg-red-500 text-white text-[10px] font-bold flex items-center justify-center">
              {unread > 99 ? '99+' : unread}
            </span>
          )}
        </button>

        <div className="relative" ref={dropdownRef}>
          <button
            type="button"
            onClick={() => setMenuOpen((prev) => !prev)}
            className="flex items-center gap-2 pl-1 pr-2 py-1 rounded-full hover:bg-surface transition-colors"
          >
            <div className="w-8 h-8 rounded-full bg-primary/15 text-primary font-bold text-xs flex items-center justify-center border border-primary/20">
              {initials}
            </div>
            <span className="hidden sm:block text-sm font-semibold text-on-surface max-w-[160px] truncate">
              {actor?.user.fullName ?? 'Tài khoản'}
            </span>
          </button>

          {menuOpen && (
            <div className="absolute right-0 mt-2 w-64 bg-white rounded-2xl shadow-xl border border-outline-variant/60 overflow-hidden z-50">
              <div className="p-4 border-b border-outline-variant/50">
                <p className="font-bold text-sm text-on-surface truncate">
                  {actor?.user.fullName}
                </p>
                <p className="text-xs text-on-surface-variant truncate">{actor?.user.email}</p>
                {actor?.company?.owner && (
                  <span className="inline-block mt-1.5 px-2 py-0.5 rounded bg-primary-container text-primary text-[10px] font-bold uppercase">
                    Company Owner
                  </span>
                )}
              </div>

              <div className="p-2 space-y-1">
                <button
                  type="button"
                  onClick={() => void handleLogout(false)}
                  className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-sm font-semibold text-red-600 hover:bg-red-50 transition-colors"
                >
                  <LogOut size={16} />
                  Đăng xuất phiên này
                </button>
                <button
                  type="button"
                  onClick={() => void handleLogout(true)}
                  className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-medium text-on-surface-variant hover:bg-surface transition-colors"
                >
                  <LogOut size={14} />
                  Đăng xuất tất cả thiết bị
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </header>
  );
}
