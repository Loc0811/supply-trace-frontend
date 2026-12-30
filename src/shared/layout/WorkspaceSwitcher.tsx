import { useEffect, useId, useRef, useState } from 'react';
import { Check, ChevronDown, ChevronRight, Search } from 'lucide-react';
import { useQuery } from '@tanstack/react-query';
import { useLocation, useNavigate } from 'react-router-dom';
import { apiClient } from '@core/api/client';
import { useAuthStore } from '@core/auth/auth.store';
import type { WorkspaceSummary } from '@core/auth/auth.types';
import { Input } from '@shared/components/Input';
import type { PageResponse } from '@shared/types/common';

interface WorkspaceMetadata { id: string; owner_company_id: string }
interface WorkspaceSwitcherProps {
  activeWorkspace: WorkspaceSummary | null;
  companyName: string;
  onNavigate?: () => void;
}

const searchable = (value: string) => value.toLocaleLowerCase('vi').normalize('NFD').replace(/\p{M}/gu, '').replace(/đ/g, 'd');

export function WorkspaceSwitcher({ activeWorkspace, companyName, onNavigate }: WorkspaceSwitcherProps) {
  const actor = useAuthStore((state) => state.actor);
  const workspaces = actor?.workspaces ?? [];
  const companyId = actor?.company?.companyId;
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const panelId = useId();
  const titleId = useId();
  const panelRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const searchRef = useRef<HTMLInputElement>(null);
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [position, setPosition] = useState({ left: 16, top: 162, maxHeight: 578 });
  const [recentIds, setRecentIds] = useState<string[]>([]);
  const recentKey = `supply-trace:recent-workspaces:${actor?.user.id}:${companyId}`;

  useEffect(() => {
    let recent: string[] = [];
    try {
      const stored: unknown = JSON.parse(sessionStorage.getItem(recentKey) ?? '[]');
      if (Array.isArray(stored)) recent = stored.filter((id): id is string => typeof id === 'string');
    } catch { /* Recent history is optional when storage is unavailable. */ }
    const allowed = new Set(workspaces.map((workspace) => workspace.id));
    recent = [...new Set([...(activeWorkspace ? [activeWorkspace.id] : []), ...recent])].filter((id) => allowed.has(id)).slice(0, 5);
    setRecentIds(recent);
    try { sessionStorage.setItem(recentKey, JSON.stringify(recent)); } catch { /* Keep switching available. */ }
  }, [activeWorkspace?.id, recentKey, workspaces]);

  useEffect(() => { if (panelRef.current?.matches(':popover-open')) panelRef.current.hidePopover(); }, [pathname]);
  useEffect(() => {
    if (!open) return;
    const frame = requestAnimationFrame(() => searchRef.current?.focus());
    const initialWidth = window.innerWidth;
    // Opening the mobile keyboard can resize height while the search field has focus.
    const close = () => { if (window.innerWidth !== initialWidth) panelRef.current?.hidePopover(); };
    window.addEventListener('resize', close);
    return () => { cancelAnimationFrame(frame); window.removeEventListener('resize', close); };
  }, [open]);

  const { data: metadata } = useQuery({
    queryKey: ['company', companyId, 'workspace-switcher'],
    queryFn: async ({ signal }) => {
      const rows: WorkspaceMetadata[] = [];
      let page = 0;
      let totalPages = 1;
      do {
        const { data } = await apiClient.get<PageResponse<WorkspaceMetadata>>('/workspaces', { params: { page, size: 100 }, signal });
        rows.push(...data.content);
        totalPages = data.totalPages;
        page += 1;
      } while (page < Math.min(totalPages, 20));
      return rows;
    },
    enabled: open && Boolean(companyId) && workspaces.length > 0,
    staleTime: 60_000,
  });

  const selectedWorkspace = activeWorkspace ?? workspaces.find((workspace) => workspace.id === recentIds[0]);
  const options = workspaces.map((workspace) => {
    const ownerId = metadata?.find((row) => row.id === workspace.id)?.owner_company_id;
    const owned = ownerId ? ownerId === companyId : undefined;
    return { ...workspace, owned, ownerName: owned ? companyName : undefined };
  }).filter((workspace) => searchable(`${workspace.name} ${workspace.ownerName ?? ''}`).includes(searchable(query.trim())));
  const recent = options.filter((workspace) => recentIds.includes(workspace.id)).sort((a, b) => recentIds.indexOf(a.id) - recentIds.indexOf(b.id));
  const others = options.filter((workspace) => !recentIds.includes(workspace.id));
  const choose = (to: string) => {
    panelRef.current?.hidePopover();
    navigate(to);
    onNavigate?.();
  };
  const renderOption = (workspace: typeof options[number]) => {
    const selected = workspace.id === selectedWorkspace?.id;
    const relation = workspace.owned === true ? 'Công ty sở hữu' : workspace.owned === false ? 'Công ty đối tác' : 'Có quyền truy cập';
    return <button key={workspace.id} type="button" aria-current={selected ? 'true' : undefined}
      onClick={() => choose(`/workspaces/${workspace.id}/overview`)}
      className={`relative min-h-[93px] w-full rounded-sm px-4 py-3 text-left ${selected ? 'bg-primary-container' : 'hover:bg-surface-container border-b border-outline-variant last:border-0'}`}>
      <span className="block truncate pe-6 text-[15px] font-bold leading-[18px]">{workspace.name}</span>
      {workspace.ownerName && <span className="mt-2 block truncate text-[13px] leading-4 text-on-surface-variant">Công ty chủ: {workspace.ownerName}</span>}
      <span className={`mt-1.5 block text-xs leading-[15px] ${selected ? 'text-link' : 'text-on-surface-variant'}`}>{relation}{selected && ' · Đang chọn'}</span>
      {selected && <Check size={20} aria-hidden="true" className="absolute right-4 top-4 text-link" />}
    </button>;
  };

  return <>
    <button ref={triggerRef} type="button" popoverTarget={panelId} aria-haspopup="dialog" aria-expanded={open} aria-controls={panelId} aria-label="Chuyển không gian"
      onClick={() => {
        const rect = triggerRef.current!.getBoundingClientRect();
        const left = Math.max(16, Math.min(rect.left, window.innerWidth - 456));
        const top = Math.max(16, Math.min(rect.bottom + 7, window.innerHeight - 320));
        setPosition({ left, top, maxHeight: window.innerHeight - top - 16 });
      }}
      className="relative mx-4 mb-[18px] mt-[11px] min-h-[65px] shrink-0 rounded-[5px] bg-sidebar-hover px-[13px] py-2.5 text-left">
      <span className="block truncate text-[15px] font-bold leading-[18px] text-white" title={companyName}>{companyName}</span>
      <span className="mt-1 block truncate pe-6 text-xs font-bold leading-[22px] text-sidebar-text">{selectedWorkspace?.name ?? 'Chọn workspace'}</span>
      <ChevronDown size={16} aria-hidden="true" className="absolute bottom-3 right-3 text-primary" />
    </button>
    <div ref={panelRef} id={panelId} popover="auto" role="dialog" aria-labelledby={titleId}
      onToggle={(event) => { setOpen(event.newState === 'open'); if (event.newState === 'closed') setQuery(''); }}
      style={position}
      className="fixed m-0 hidden w-[440px] max-w-[calc(100vw-32px)] flex-col overflow-y-auto rounded-[3px] border border-outline-strong bg-surface-container-low p-0 font-inter text-on-surface shadow-lg [&:popover-open]:flex">
      <div className="shrink-0 px-5 pb-[21px] pt-3.5">
        <h2 id={titleId} className="text-lg font-bold leading-[22px]">Chuyển không gian làm việc</h2>
        <p className="mt-2 text-[13px] leading-4 text-on-surface-variant">Các workspace bạn có quyền truy cập</p>
        <div className="relative mt-4">
          <Input ref={searchRef} type="search" value={query} onChange={(event) => setQuery(event.target.value)} aria-label="Tìm workspace"
            placeholder="Tìm theo tên workspace hoặc công ty chủ" autoComplete="off"
            className="min-h-11! rounded-[3px] border-control-outline py-2.5 ps-10 text-sm! leading-5" />
          <Search size={18} aria-hidden="true" className="pointer-events-none absolute left-3 top-[13px] text-on-surface-variant" />
        </div>
      </div>
      <div className="custom-scrollbar min-h-0 flex-1 overflow-y-auto px-3 pb-2">
        {query.trim() ? <>
          <p className="mb-3 px-2 text-xs font-bold leading-[15px] text-on-surface-variant">KẾT QUẢ TÌM KIẾM</p>
          {options.map(renderOption)}
        </> : <>
          {recent.length > 0 && <><p className="mb-3 px-2 text-xs font-bold leading-[15px] text-on-surface-variant">GẦN ĐÂY</p>{recent.map(renderOption)}</>}
          {others.length > 0 && <><p className={`${recent.length ? 'mt-4' : ''} mb-3 px-2 text-xs font-bold leading-[15px] text-on-surface-variant`}>{recent.length ? 'WORKSPACE KHÁC' : 'WORKSPACE CỦA BẠN'}</p>{others.map(renderOption)}</>}
        </>}
        {options.length === 0 && <p role="status" className="px-2 py-5 text-sm text-on-surface-variant">{query.trim() ? 'Không tìm thấy workspace phù hợp.' : 'Bạn chưa tham gia workspace nào.'}</p>}
      </div>
      <div className="shrink-0 border-t border-outline-variant px-5 pb-5 pt-3.5">
        <p className="text-[13px] leading-4 text-on-surface-variant">Mỗi workspace có dữ liệu và quyền riêng.</p>
        <button type="button" onClick={() => choose('/home/workspaces')} className="mt-5 flex min-h-11 w-full items-center justify-between rounded-sm bg-surface-container px-5 text-sm font-bold hover:bg-surface-container-highest">Xem tất cả workspace<ChevronRight size={18} aria-hidden="true" className="text-on-surface-variant" /></button>
      </div>
    </div>
  </>;
}
