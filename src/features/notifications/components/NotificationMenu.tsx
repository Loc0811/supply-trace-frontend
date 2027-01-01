import { useEffect, useId, useLayoutEffect, useRef, useState, type KeyboardEvent } from 'react';
import { MoreHorizontal, type LucideIcon } from 'lucide-react';

interface MenuAction { label: string; Icon: LucideIcon; disabled?: boolean; onSelect: () => void }

export function NotificationMenu({ label, actions, row = false }: { label: string; actions: MenuAction[]; row?: boolean }) {
  const [open, setOpen] = useState(false), [position, setPosition] = useState({ top: 0, left: 0 }), uid = useId();
  const root = useRef<HTMLDivElement>(null), trigger = useRef<HTMLButtonElement>(null), menu = useRef<HTMLDivElement>(null), last = useRef(false);
  const close = (restore = false) => { setOpen(false); if (restore) trigger.current?.focus(); };
  useLayoutEffect(() => {
    if (!open || !trigger.current || !menu.current) return;
    const rect = trigger.current.getBoundingClientRect(), { offsetWidth: width, offsetHeight: height } = menu.current;
    setPosition({
      left: Math.max(12, Math.min(rect.right - width, window.innerWidth - width - 12)),
      top: Math.max(12, Math.min(rect.bottom + height + 8 <= window.innerHeight - 12 ? rect.bottom + 4 : rect.top - height - 4, window.innerHeight - height - 12)),
    });
    const options = menu.current.querySelectorAll<HTMLButtonElement>('[role="menuitem"]:not(:disabled)');
    (last.current ? options[options.length - 1] : options[0])?.focus();
    if (!options.length) menu.current.focus();
  }, [open]);
  useEffect(() => {
    if (!open) return;
    const outside = (event: PointerEvent) => { if (!root.current?.contains(event.target as Node)) setOpen(false); };
    const scroll = (event: Event) => { if (!menu.current?.contains(event.target as Node)) setOpen(false); };
    const resize = () => setOpen(false);
    document.addEventListener('pointerdown', outside);
    document.addEventListener('scroll', scroll, true); window.addEventListener('resize', resize);
    return () => { document.removeEventListener('pointerdown', outside); document.removeEventListener('scroll', scroll, true); window.removeEventListener('resize', resize); };
  }, [open]);
  function keyDown(event: KeyboardEvent<HTMLDivElement>) {
    if (event.key === 'Escape' && open) { event.preventDefault(); event.stopPropagation(); close(true); return; }
    if (event.key === 'Tab') { setOpen(false); return; }
    if (!['ArrowDown', 'ArrowUp', 'Home', 'End'].includes(event.key)) return;
    event.preventDefault(); event.stopPropagation();
    if (!open) { last.current = event.key === 'ArrowUp' || event.key === 'End'; setOpen(true); return; }
    const options = [...(menu.current?.querySelectorAll<HTMLButtonElement>('[role="menuitem"]:not(:disabled)') ?? [])];
    const index = options.findIndex((option) => option === document.activeElement);
    const next = event.key === 'Home' ? 0 : event.key === 'End' ? options.length - 1 : (index + (event.key === 'ArrowUp' ? -1 : 1) + options.length) % options.length;
    options[next]?.focus();
  }
  return <div ref={root} className="relative shrink-0" onKeyDown={keyDown} onBlur={(event) => {
    if (event.relatedTarget && !event.currentTarget.contains(event.relatedTarget as Node)) setOpen(false);
  }}>
    <button ref={trigger} type="button" aria-label={label} aria-haspopup="menu" aria-expanded={open} aria-controls={open ? uid : undefined}
      onClick={() => { last.current = false; setOpen((value) => !value); }}
      className={'grid place-items-center rounded-full transition-opacity hover:bg-surface ' + (row
        ? 'size-8 border border-outline-variant bg-white shadow-sm ' + (open ? '' : 'lg:opacity-0 lg:group-hover:opacity-100 lg:group-focus-within:opacity-100 [@media(pointer:coarse)]:opacity-100')
        : 'size-10 text-on-surface-variant')}><MoreHorizontal size={row ? 18 : 23} aria-hidden="true" /></button>
    {open && <div ref={menu} id={uid} role="menu" aria-label={label} tabIndex={-1}
      style={position} className="fixed z-50 max-h-[calc(100dvh-24px)] w-64 max-w-[calc(100vw-64px)] space-y-1 overflow-y-auto rounded-lg border border-outline-variant bg-white p-1.5 shadow-lg">
      {actions.map(({ label: text, Icon, disabled, onSelect }) => <button key={text} type="button" role="menuitem" tabIndex={-1} disabled={disabled}
        onClick={() => { close(true); onSelect(); }} className="flex min-h-11 w-full items-center gap-2.5 rounded-md px-3 py-2 text-left text-sm font-medium hover:bg-surface disabled:cursor-not-allowed disabled:opacity-50">
        <Icon size={18} className="shrink-0" aria-hidden="true" />{text}
      </button>)}
    </div>}
  </div>;
}
