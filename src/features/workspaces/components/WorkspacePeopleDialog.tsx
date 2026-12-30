import { useEffect, useId, useRef, type ReactNode } from 'react';
import { X } from 'lucide-react';

export function WorkspacePeopleDialog({ title, description, busy, onClose, children }: {
  title: string; description: string; busy: boolean; onClose: () => void; children: ReactNode;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const id = useId();
  useEffect(() => {
    const dialog = ref.current!;
    const previous = document.activeElement as HTMLElement | null;
    if (!dialog.open) dialog.showModal();
    return () => { if (dialog.open) dialog.close(); if (previous?.isConnected) previous.focus(); };
  }, []);
  return <dialog ref={ref} aria-labelledby={`${id}-title`} aria-describedby={`${id}-description`} aria-busy={busy}
    onCancel={(event) => { event.preventDefault(); if (!busy) onClose(); }}
    className="m-auto max-h-[calc(100dvh-32px)] w-[min(720px,calc(100vw-32px))] max-w-none overflow-y-auto rounded-md border border-outline-variant bg-surface-container-low p-5 text-on-surface backdrop:bg-inverse-surface/60 sm:p-8">
    <header className="mb-6 flex items-start justify-between gap-3">
      <div className="min-w-0"><h2 id={`${id}-title`} className="text-2xl font-bold">{title}</h2><p id={`${id}-description`} className="mt-3 text-sm leading-6 text-on-surface-variant">{description}</p></div>
      <button type="button" aria-label="Đóng hộp thoại" disabled={busy} onClick={onClose} className="grid size-11 shrink-0 place-items-center rounded-md hover:bg-surface"><X size={20} aria-hidden="true" /></button>
    </header>
    {children}
  </dialog>;
}
