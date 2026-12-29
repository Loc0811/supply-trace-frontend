import { useEffect, useRef } from 'react';
import { useLocation } from 'react-router-dom';
import { X } from 'lucide-react';
import type { WorkspaceSummary } from '@core/auth/auth.types';
import type { UUID } from '@shared/types/common';
import { NavigationDrawer } from './NavigationDrawer';

interface MobileDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  activeWorkspace: WorkspaceSummary | null;
  activeWorkspaceId: UUID | null;
  companyName: string;
}

export function MobileDrawer({ isOpen, onClose, activeWorkspace, activeWorkspaceId, companyName }: MobileDrawerProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const closeRef = useRef(onClose);
  closeRef.current = onClose;
  const location = useLocation();
  useEffect(() => { closeRef.current(); }, [location.key]);
  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog || !isOpen) return;
    const previousFocus = document.activeElement as HTMLElement | null;
    const previousOverflow = document.body.style.overflow;
    if (!dialog.open) dialog.showModal();
    document.body.style.overflow = 'hidden';
    const desktop = window.matchMedia('(min-width: 1024px)');
    const resize = () => { if (desktop.matches) closeRef.current(); };
    desktop.addEventListener('change', resize);
    return () => {
      if (dialog.open) dialog.close();
      document.body.style.overflow = previousOverflow;
      desktop.removeEventListener('change', resize);
      if (previousFocus?.isConnected) previousFocus.focus();
    };
  }, [isOpen]);
  return <dialog ref={dialogRef} id="mobile-navigation" aria-label="Điều hướng chính" onCancel={(event) => { event.preventDefault(); onClose(); }}
    onClick={(event) => { if (event.target === event.currentTarget) onClose(); }}
    className="fixed inset-y-0 left-0 m-0 h-dvh max-h-none w-[min(300px,90vw)] max-w-none border-0 bg-inverse-surface p-0 text-sidebar-text backdrop:bg-inverse-surface/60">
    <div className="flex h-full min-h-0 flex-col">
      <button autoFocus type="button" onClick={onClose} className="absolute right-2 top-4 z-10 grid size-11 place-items-center rounded-md hover:bg-sidebar-hover" aria-label="Đóng menu"><X size={20} /></button>
      <NavigationDrawer activeWorkspace={activeWorkspace} activeWorkspaceId={activeWorkspaceId} companyName={companyName} onNavigate={onClose} />
    </div>
  </dialog>;
}
