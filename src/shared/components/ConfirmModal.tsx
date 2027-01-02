import { useEffect, useId, useRef, type MouseEvent, type ReactNode } from 'react';
import { AlertTriangle } from 'lucide-react';
import { Button } from './Button';

export interface ConfirmModalProps {
  isOpen: boolean;
  title: string;
  description: string;
  confirmLabel?: string;
  cancelLabel?: string;
  variant?: 'danger' | 'primary';
  isPending?: boolean;
  children?: ReactNode;
  onConfirm: () => void;
  onClose: () => void;
}

export function ConfirmModal({
  isOpen, title, description, confirmLabel = 'Xác nhận', cancelLabel = 'Hủy',
  variant = 'danger', isPending = false, children, onConfirm, onClose,
}: ConfirmModalProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const id = useId();

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (isOpen && !dialog.open) dialog.showModal();
    if (!isOpen && dialog.open) dialog.close();
    return () => { if (dialog.open) dialog.close(); };
  }, [isOpen]);

  const handleBackdropClick = (event: MouseEvent<HTMLDialogElement>) => {
    if (isPending || event.target !== event.currentTarget) return;
    const rect = event.currentTarget.getBoundingClientRect();
    if (event.clientX < rect.left || event.clientX > rect.right
      || event.clientY < rect.top || event.clientY > rect.bottom) onClose();
  };

  return (
    <dialog ref={dialogRef} aria-labelledby={`${id}-title`} aria-describedby={`${id}-description`}
      aria-busy={isPending} onClick={handleBackdropClick}
      onKeyDown={(event) => {
        if (event.key !== 'Tab') return;
        const buttons = event.currentTarget.querySelectorAll<HTMLElement>('button:not(:disabled), textarea:not(:disabled), input:not(:disabled)');
        const first = buttons[0];
        const last = buttons[buttons.length - 1];
        if (!first) {
          event.preventDefault();
          event.currentTarget.focus();
        } else if (event.shiftKey && document.activeElement === first) {
          event.preventDefault();
          last.focus();
        } else if (!event.shiftKey && document.activeElement === last) {
          event.preventDefault();
          first.focus();
        }
      }}
      onCancel={(event) => { event.preventDefault(); if (!isPending) onClose(); }}
      className="m-auto max-h-[calc(100svh-2rem)] w-[calc(100%-2rem)] max-w-md overflow-y-auto rounded-2xl border border-outline-variant/40 bg-surface-container-low p-6 text-on-surface shadow-2xl backdrop:bg-inverse-surface/60 backdrop:backdrop-blur-sm">
      <div className="flex items-start gap-3">
        <div className={`flex size-11 shrink-0 items-center justify-center rounded-xl ${variant === 'danger' ? 'bg-red-500/10 text-red-500' : 'bg-primary/10 text-primary'}`}>
          <AlertTriangle size={20} aria-hidden="true" />
        </div>
        <div className="min-w-0">
          <h2 id={`${id}-title`} className="font-manrope text-lg font-extrabold wrap-anywhere">{title}</h2>
          <p id={`${id}-description`} className="mt-1 text-sm wrap-anywhere text-on-surface-variant">{description}</p>
        </div>
      </div>
      {children && <div className="mt-4">{children}</div>}
      <div className="mt-5 flex flex-wrap gap-2.5 pt-1">
        <Button onClick={onClose} disabled={isPending} variant="secondary" className="flex-1" autoFocus>
          {cancelLabel}
        </Button>
        <Button onClick={onConfirm} variant={variant} loading={isPending} className="flex-1">
          {confirmLabel}
        </Button>
      </div>
    </dialog>
  );
}
