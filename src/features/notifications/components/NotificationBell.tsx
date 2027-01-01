import { useEffect, useId, useRef, useState } from 'react';
import { Bell } from 'lucide-react';
import { useLocation } from 'react-router-dom';
import { useAuthStore } from '@core/auth/auth.store';
import { useUiStore } from '@core/ui/ui.store';
import { NotificationList } from './NotificationList';
import { notificationError, useUnreadNotifications } from '../api/notifications.api';

export function NotificationBell() {
  const userId = useAuthStore((s) => s.actor?.user.id ?? ''), unread = useUnreadNotifications(userId);
  const [open, setOpen] = useState(false), uid = useId(), location = useLocation();
  const root = useRef<HTMLDivElement>(null), trigger = useRef<HTMLButtonElement>(null), panel = useRef<HTMLDivElement>(null);
  const count = unread.data?.totalElements ?? 0;
  useEffect(() => { if (unread.error) useUiStore.getState().toastError(notificationError(unread.error)); }, [unread.error]);
  useEffect(() => { setOpen(false); }, [location.key, userId]);
  useEffect(() => {
    if (!open) return;
    panel.current?.querySelector<HTMLButtonElement>('button')?.focus();
    const outside = (event: PointerEvent) => { if (!root.current?.contains(event.target as Node)) setOpen(false); };
    const escape = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && !event.defaultPrevented && !(event.target instanceof Element && event.target.closest('dialog'))) {
        event.preventDefault(); setOpen(false); trigger.current?.focus();
      }
    };
    const focus = (event: FocusEvent) => { if (!root.current?.contains(event.target as Node)) setOpen(false); };
    document.addEventListener('pointerdown', outside); document.addEventListener('keydown', escape); document.addEventListener('focusin', focus);
    return () => { document.removeEventListener('pointerdown', outside); document.removeEventListener('keydown', escape); document.removeEventListener('focusin', focus); };
  }, [open]);
  return <div className="relative" ref={root}>
    <button ref={trigger} type="button" aria-label={count ? `Thông báo, ${count} chưa đọc` : 'Thông báo'} aria-expanded={open} aria-controls={uid} aria-haspopup="dialog"
      onClick={() => setOpen((value) => !value)} className="relative grid size-11 place-items-center rounded-md hover:bg-surface">
      <Bell size={20} aria-hidden="true" />{count > 0 && <span aria-hidden="true" className="absolute -top-0.5 -right-1 min-w-5 rounded-full bg-primary px-1 text-center text-[10px] font-bold leading-5 text-on-primary">{count > 99 ? '99+' : count}</span>}
    </button>
    {open && <div id={uid} role="dialog" aria-labelledby={uid + '-title'} ref={panel}
      className="fixed top-[68px] right-3 z-50 flex max-h-[calc(100dvh-88px)] w-[calc(100vw-24px)] max-w-96 flex-col overflow-hidden rounded-md border border-outline-variant bg-white shadow-xl sm:absolute sm:top-full sm:right-0 sm:mt-2 sm:w-96">
      <NotificationList key={userId} userId={userId} compact headingId={uid + '-title'} onNavigate={() => setOpen(false)} />
    </div>}
  </div>;
}
