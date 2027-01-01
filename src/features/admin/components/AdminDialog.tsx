import { useEffect, useId, useRef, type ReactNode } from 'react';
import { X } from 'lucide-react';

export function AdminDialog({ title, children, onClose, busy = false }: { title: string; children: ReactNode; onClose: () => void; busy?: boolean }) {
  const ref = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  useEffect(() => {
    const dialog = ref.current!;
    const previous = document.activeElement as HTMLElement | null;
    if (!dialog.open) dialog.showModal();
    return () => { if (dialog.open) dialog.close(); if (previous?.isConnected) previous.focus(); };
  }, []);
  return <dialog ref={ref} aria-labelledby={titleId} aria-busy={busy} onCancel={(event) => { event.preventDefault(); if (!busy) onClose(); }}
    className="m-auto max-h-[calc(100dvh-32px)] w-[min(900px,calc(100vw-32px))] max-w-none overflow-y-auto rounded-md border border-outline-strong bg-surface-container-low p-4 text-on-surface backdrop:bg-inverse-surface/40 sm:p-6">
    <header className="mb-5 flex items-center justify-between gap-3"><h2 id={titleId} className="min-w-0 break-words text-xl font-bold">{title}</h2><button type="button" aria-label={`Đóng ${title}`} onClick={onClose} disabled={busy} autoFocus className="grid size-11 shrink-0 place-items-center rounded-md hover:bg-surface disabled:opacity-60"><X size={20} aria-hidden="true" /></button></header>
    {children}
  </dialog>;
}
