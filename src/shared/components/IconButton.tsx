import { useAnchoredPopover } from '@shared/hooks/useAnchoredPopover';
import { LoaderCircle } from 'lucide-react';
import { useId, type ComponentPropsWithoutRef, type ReactNode } from 'react';
import { Link, type LinkProps } from 'react-router-dom';

type Common = { label: string; children: ReactNode; variant?: 'neutral' | 'primary' | 'danger'; disabled?: boolean; loading?: boolean };
export type IconButtonProps = Common & (
  | ({ to: LinkProps['to'] } & Omit<LinkProps, keyof Common | 'title' | 'aria-label'>)
  | ({ to?: undefined } & Omit<ComponentPropsWithoutRef<'button'>, keyof Common | 'title' | 'aria-label'>)
);
const tones = {
  neutral: 'bg-surface-container/75 text-on-surface-variant hover:bg-primary-container/80 hover:text-link',
  primary: 'bg-primary-container/65 text-link hover:bg-primary-container',
  danger: 'bg-error/10 text-error hover:bg-error/15',
};

export function IconButton({ label, children, variant = 'neutral', disabled = false, loading = false, ...props }: IconButtonProps) {
  const uid = useId(), popover = useAnchoredPopover('top'), busy = disabled || loading;
  const className = ['inline-flex size-10 shrink-0 items-center justify-center rounded-md transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-link disabled:cursor-not-allowed disabled:opacity-45 aria-disabled:opacity-45 [&_svg]:size-[18px]', busy ? 'text-on-surface-variant' : tones[variant], props.className].filter(Boolean).join(' ');
  const content = loading ? <LoaderCircle className="animate-spin" aria-hidden="true" /> : children;
  return <span className="inline-flex align-middle" onPointerEnter={popover.show} onPointerLeave={() => popover.hide()}
    onFocusCapture={(event) => { if (event.target.matches(':focus-visible')) popover.show(); }} onBlurCapture={() => popover.hide()}>
    {props.to !== undefined ? <Link {...props as LinkProps} ref={(node) => { popover.anchorRef.current = node; }} to={props.to}
      className={className} aria-label={label} aria-describedby={popover.open ? uid : undefined} aria-busy={loading || undefined} aria-disabled={busy || undefined} tabIndex={busy ? -1 : props.tabIndex}
      onClick={(event) => { if (busy) event.preventDefault(); else { popover.hide(); (props as LinkProps).onClick?.(event); } }}>
      {content}
    </Link> : <button {...props as ComponentPropsWithoutRef<'button'>} ref={(node) => { popover.anchorRef.current = node; }}
      type={props.type ?? 'button'} disabled={busy} className={className} aria-label={label} aria-describedby={popover.open ? uid : undefined} aria-busy={loading || undefined}
      onClick={(event) => { popover.hide(); (props as ComponentPropsWithoutRef<'button'>).onClick?.(event); }}>
      {content}
    </button>}
    <div ref={popover.panelRef} id={uid} popover="manual" role="tooltip" onToggle={popover.onToggle} style={popover.position}
      className="pointer-events-none fixed m-0 w-max max-w-[min(280px,calc(100vw-16px))] rounded-md border border-outline-strong bg-inverse-surface px-3 py-2 text-center text-xs font-medium text-white shadow-lg">
      {label}
    </div>
  </span>;
}
