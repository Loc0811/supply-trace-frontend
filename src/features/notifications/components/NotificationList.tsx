import { useEffect, useId, useRef, useState } from 'react';
import { Bell, Check, Monitor } from 'lucide-react';
import { useIsMutating } from '@tanstack/react-query';
import { Link, useNavigate } from 'react-router-dom';
import { parseApiError } from '@core/api/problem';
import { getSessionVersion } from '@core/api/tokens';
import { useAuthStore } from '@core/auth/auth.store';
import { useUiStore } from '@core/ui/ui.store';
import { Button, LoadingSpinner, Select } from '@shared/components';
import { needsNotificationWorkspace, notificationDestination } from '../api/notification.navigation';
import { notificationError, notificationKeys, useInfiniteNotifications, useReadNotification, useUnreadNotifications } from '../api/notifications.api';
import type { NotificationView } from '../types';
import { NotificationItem } from './NotificationItem';
import { NotificationMenu } from './NotificationMenu';

export function NotificationList({ userId, compact = false, headingId, onNavigate }: { userId: string; compact?: boolean; headingId?: string; onNavigate?: () => void }) {
  const actor = useAuthStore((s) => s.actor), navigate = useNavigate(), uid = useId();
  const [unreadOnly, setUnreadOnly] = useState(false), [now, setNow] = useState(Date.now);
  const [target, setTarget] = useState<NotificationView | null>(null);
  const query = useInfiniteNotifications(userId, unreadOnly, compact ? 10 : 20), unread = useUnreadNotifications(userId), read = useReadNotification(userId);
  const busy = useIsMutating({ mutationKey: notificationKeys.user(userId) }) > 0;
  const forbidden = query.isError && parseApiError(query.error).status === 403;
  useEffect(() => { if (query.error) useUiStore.getState().toastError(notificationError(query.error)); }, [query.error]);
  useEffect(() => { const timer = window.setInterval(() => setNow(Date.now()), 60_000); return () => clearInterval(timer); }, []);
  const unique = new Map<string, NotificationView>();
  for (const page of query.data?.pages ?? []) for (const item of page.content) if (!unique.has(item.id)) unique.set(item.id, item);
  const items = [...unique.values()];
  const recent = (item: NotificationView) => Date.parse(item.createdAt) >= now - 24 * 60 * 60_000;
  const groups = [{ title: 'Mới', items: items.filter(recent) }, { title: 'Trước đó', items: items.filter((item) => !recent(item)) }].filter((group) => group.items.length);
  const Heading = compact ? 'h2' : 'h1';
  const GroupHeading = compact ? 'h3' : 'h2';

  function go(href: string) { onNavigate?.(); navigate(href); }
  async function open(item: NotificationView) {
    if (!actor || busy) return;
    const session = getSessionVersion();
    try {
      if (!item.readAt) await read.mutateAsync(item.id);
      if (session !== getSessionVersion() || useAuthStore.getState().actor?.user.id !== userId) return;
      if (!canOpen(item)) return;
      if (needsNotificationWorkspace(item) && actor.workspaces.length > 1) return setTarget(item);
      const href = notificationDestination(item, actor, actor.workspaces[0]?.id);
      if (href) go(href);
    } catch { /* The mutation displays the error toast. */ }
  }
  function canOpen(item: NotificationView) {
    return !!actor && !!notificationDestination(item, actor, actor.workspaces[0]?.id);
  }
  return <>
    <header className="flex shrink-0 items-center justify-between gap-3 px-4 pt-4 sm:px-5">
      <Heading id={headingId} className="text-[24px] font-bold">Thông báo</Heading>
      <NotificationMenu label="Tùy chọn thông báo" actions={[
        { label: 'Đánh dấu tất cả là đã đọc', Icon: Check, disabled: !unread.data?.totalElements || busy, onSelect: () => void read.mutateAsync(null).catch(() => {}) },
        ...(compact ? [{ label: 'Mở thông báo', Icon: Monitor, onSelect: () => go('/home/notifications') }] : []),
      ]} />
    </header>
    <div className="shrink-0 px-4 py-3 sm:px-5">
      <div role="group" aria-label="Lọc thông báo" className="flex gap-1">
        {([{ value: false, label: 'Tất cả' }, { value: true, label: 'Chưa đọc' }]).map(({ value, label }) => <button type="button" key={label}
          aria-pressed={unreadOnly === value} onClick={() => setUnreadOnly(value)}
          className="min-h-10 rounded-full px-3 text-sm font-semibold text-on-surface-variant hover:bg-surface aria-pressed:bg-primary-container aria-pressed:text-link">{label}</button>)}
      </div>
    </div>
    <div className={compact ? 'min-h-0 max-h-[min(560px,calc(100dvh-200px))] flex-1 overflow-y-auto p-1.5' : 'p-2 sm:p-3'} aria-busy={query.isFetching}>
      {!items.length && query.isPending ? <LoadingSpinner label="Đang tải thông báo..." /> : !items.length && query.isError ? <div className="space-y-3 p-5 text-sm text-on-surface-variant">
        <p role="status">{forbidden ? 'Bạn không có quyền xem mục này.' : 'Chưa tải được thông báo.'}</p>
        {!forbidden && <Button variant="secondary" onClick={() => void query.refetch()}>Thử lại</Button>}
      </div> : !items.length ? <div role="status" className="flex flex-col items-center gap-3 px-4 py-10 text-center text-sm text-on-surface-variant">
        <Bell size={28} aria-hidden="true" />{unreadOnly ? 'Bạn đã đọc hết thông báo.' : 'Chưa có thông báo.'}
      </div> : groups.map((group, index) => <section key={group.title} aria-label={group.title} className="mb-3 last:mb-0">
        <div className="flex items-center justify-between gap-3 px-2.5 pb-1">
          <GroupHeading className="font-bold">{group.title}</GroupHeading>
          {compact && index === 0 && <Link to="/home/notifications" onClick={onNavigate} className="inline-flex min-h-10 items-center text-sm font-semibold text-link hover:underline">Xem tất cả</Link>}
        </div>
        <ul aria-label={`Thông báo ${group.title.toLocaleLowerCase('vi')}`} className="space-y-1">{group.items.map((item) => <NotificationItem key={item.id} item={item} now={now} busy={busy} canOpen={canOpen(item)}
          onOpen={() => void open(item)} onRead={() => void read.mutateAsync(item.id).catch(() => {})} />)}</ul>
      </section>)}
      {query.hasNextPage && <Button variant="secondary" loading={query.isFetchingNextPage} loadingText="Đang tải thông báo..." disabled={query.isFetching}
        onClick={() => void query.fetchNextPage().catch(() => {})} className="mt-2 w-full rounded-md! bg-surface-container! py-2.5! enabled:hover:bg-surface-container-high!">
        {query.isFetchNextPageError ? 'Thử tải thông báo trước đó' : 'Xem thông báo trước đó'}
      </Button>}
    </div>
    {target && actor && <NotificationWorkspaceDialog key={target.id} uid={uid} workspaces={actor.workspaces} onClose={() => setTarget(null)} onOpen={(workspaceId) => {
      const href = notificationDestination(target, actor, workspaceId); if (href) { setTarget(null); go(href); }
    }} />}
  </>;
}

function NotificationWorkspaceDialog({ uid, workspaces, onClose, onOpen }: {
  uid: string; workspaces: { id: string; name: string }[]; onClose: () => void; onOpen: (workspaceId: string) => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null), [workspaceId, setWorkspaceId] = useState('');
  useEffect(() => {
    const previous = document.activeElement instanceof HTMLElement ? document.activeElement : null, modal = dialog.current;
    if (modal && !modal.open) modal.showModal();
    return () => { if (modal?.open) modal.close(); if (previous?.isConnected) previous.focus(); };
  }, []);
  return <dialog ref={dialog} aria-labelledby={uid + '-target'} onCancel={onClose}
    className="fixed inset-0 m-auto w-[calc(100%-2rem)] max-w-md space-y-5 rounded-md border border-outline-variant bg-white p-6 backdrop:bg-black/40">
    <h2 id={uid + '-target'} className="text-lg font-bold">Mở bản ghi trong không gian</h2>
    <Select label="Chọn không gian của bản ghi" value={workspaceId} onChange={(event) => setWorkspaceId(event.target.value)} options={workspaces.map((w) => ({ value: w.id, label: w.name }))} />
    <div className="flex justify-end gap-3"><Button variant="secondary" onClick={onClose}>Đóng</Button><Button disabled={!workspaceId} onClick={() => onOpen(workspaceId)}>Mở bản ghi</Button></div>
  </dialog>;
}
