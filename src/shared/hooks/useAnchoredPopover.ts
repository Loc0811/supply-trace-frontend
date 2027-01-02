import { useCallback, useLayoutEffect, useRef, useState, type CSSProperties } from 'react';

export function useAnchoredPopover(placement: 'top' | 'bottom' = 'bottom') {
  const anchorRef = useRef<HTMLElement | null>(null);
  const panelRef = useRef<HTMLDivElement>(null);
  const [open, setOpen] = useState(false);
  const [position, setPosition] = useState<CSSProperties>({});
  const hide = useCallback((restoreFocus = false) => {
    if (panelRef.current?.matches(':popover-open')) panelRef.current.hidePopover();
    setOpen(false);
    if (restoreFocus) anchorRef.current?.focus({ preventScroll: true });
  }, []);
  useLayoutEffect(() => {
    if (!open || !panelRef.current || !anchorRef.current) return;
    const panel = panelRef.current;
    if (!panel.matches(':popover-open')) panel.showPopover();
    const place = () => {
    if (!anchorRef.current) return;
    const anchor = anchorRef.current.getBoundingClientRect(), box = panel.getBoundingClientRect();
    const below = anchor.bottom + 8, above = anchor.top - box.height - 8;
    const top = placement === 'top' ? (above >= 8 ? above : below) : (below + box.height <= innerHeight - 8 ? below : above);
    const rawLeft = placement === 'top' ? anchor.left + (anchor.width - box.width) / 2 : anchor.left;
    setPosition({ left: Math.max(8, Math.min(rawLeft, innerWidth - box.width - 8)), top: Math.max(8, Math.min(top, innerHeight - box.height - 8)) });
    };
    place();
    const observer = new ResizeObserver(place);
    observer.observe(panel);
    const resize = () => hide();
    const scroll = (event: Event) => { if (event.target instanceof Node && !panel.contains(event.target)) hide(); };
    window.addEventListener('resize', resize);
    window.addEventListener('scroll', scroll, true);
    return () => {
      observer.disconnect();
      window.removeEventListener('resize', resize);
      window.removeEventListener('scroll', scroll, true);
      if (panel.isConnected && panel.matches(':popover-open')) panel.hidePopover();
    };
  }, [open, hide, placement]);
  return { anchorRef, panelRef, open, position, show: () => setOpen(true), hide, toggle: () => open ? hide() : setOpen(true),
    onToggle: (event: { newState: string }) => { if (event.newState === 'closed') setOpen(false); } };
}
