import { Package, Truck, X } from 'lucide-react';
import { useEffect, useId, useRef, useState } from 'react';

export interface MediaThumbnailProps {
  src?: string | null;
  alt: string;
  fallbackIcon: 'product' | 'vehicle';
  className?: string;
}

export function MediaThumbnail({ src, alt, fallbackIcon, className }: MediaThumbnailProps) {
  const [failedSrc, setFailedSrc] = useState<string | null>(null);
  const [open, setOpen] = useState(false);
  const dialogRef = useRef<HTMLDialogElement>(null);
  const titleId = useId();

  useEffect(() => {
    setFailedSrc(null);
  }, [src]);

  useEffect(() => {
    const el = dialogRef.current;
    if (!open || !el) return;
    const previous = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    if (!el.open) el.showModal();
    return () => {
      if (el.open) el.close();
      if (previous?.isConnected) previous.focus({ preventScroll: true });
    };
  }, [open]);

  const Fallback = fallbackIcon === 'vehicle' ? Truck : Package;
  const showImage = Boolean(src) && failedSrc !== src;
  const sizeClass = ['size-12 shrink-0 overflow-hidden rounded-md border border-outline-variant bg-surface', className].filter(Boolean).join(' ');

  if (!showImage) {
    return (
      <span aria-hidden="true" className={`${sizeClass} inline-grid place-items-center text-on-surface-variant`}>
        <Fallback size={20} />
      </span>
    );
  }

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        aria-label={`Xem ảnh ${alt}`}
        className={`${sizeClass} block cursor-zoom-in p-0 transition-opacity hover:opacity-90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-link`}
      >
        <img
          src={src ?? ''}
          alt={alt}
          onError={() => setFailedSrc(src ?? null)}
          className="size-full object-cover"
        />
      </button>
      {open && (
        <dialog
          ref={dialogRef}
          aria-labelledby={titleId}
          onCancel={(event) => {
            event.preventDefault();
            setOpen(false);
          }}
          onClick={(event) => {
            if (event.currentTarget === event.target) setOpen(false);
          }}
          className="m-auto max-h-[calc(100dvh-2rem)] w-[min(720px,calc(100%-2rem))] overflow-hidden rounded-lg border border-outline-variant bg-white p-0 text-on-surface shadow-2xl backdrop:bg-inverse-surface/60"
        >
          <header className="flex items-center justify-between gap-3 border-b border-outline-variant px-5 py-3">
            <h2 id={titleId} className="truncate text-sm font-semibold">{alt}</h2>
            <button
              type="button"
              onClick={() => setOpen(false)}
              aria-label="Đóng ảnh"
              className="grid size-9 shrink-0 place-items-center rounded-md text-on-surface-variant hover:bg-surface"
            >
              <X size={18} aria-hidden="true" />
            </button>
          </header>
          <div className="flex max-h-[calc(100dvh-7rem)] items-center justify-center bg-surface p-4">
            <img src={src ?? ''} alt={alt} className="max-h-[calc(100dvh-9rem)] w-auto max-w-full rounded-md object-contain" />
          </div>
        </dialog>
      )}
    </>
  );
}
