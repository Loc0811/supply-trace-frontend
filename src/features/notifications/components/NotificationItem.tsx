import { Bell, Check, ExternalLink, FileText, Gavel, Link2, Truck, Users } from 'lucide-react';
import { formatDateTime } from '@shared/utils/format';
import type { NotificationView } from '../types';
import { NotificationMenu } from './NotificationMenu';

function relativeTime(createdAt: string, now: number) {
  const timestamp = Date.parse(createdAt);
  if (!Number.isFinite(timestamp)) return 'Chưa rõ thời gian';
  const minutes = Math.floor(Math.max(0, now - timestamp) / 60_000);
  if (minutes < 1) return 'Vừa xong';
  if (minutes < 60) return `${minutes} phút`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours} giờ`;
  const days = Math.floor(hours / 24);
  return days < 7 ? `${days} ngày` : days < 30 ? `${Math.floor(days / 7)} tuần`
    : days < 365 ? `${Math.floor(days / 30)} tháng` : `${Math.floor(days / 365)} năm`;
}

export function NotificationItem({ item, now, busy, canOpen, onOpen, onRead }: {
  item: NotificationView; now: number; busy: boolean; canOpen: boolean; onOpen: () => void; onRead: () => void;
}) {
  const unread = !item.readAt;
  const Icon = item.type.startsWith('TRIP_') || item.type.startsWith('TRANSPORT_') ? Truck
    : item.type.startsWith('SUPPLY_') ? Gavel
      : item.type.startsWith('MAPPING_') ? Link2
        : item.type.startsWith('COMPANY_') || item.type.startsWith('WORKSPACE_') ? Users
          : item.type.startsWith('AI_') || item.type.startsWith('CERTIFICATE_') || item.type.startsWith('JOURNAL_') ? FileText
            : Bell;
  const actions = [
    ...(unread ? [{ label: 'Đánh dấu là đã đọc', Icon: Check, disabled: busy, onSelect: onRead }] : []),
    ...(canOpen ? [{ label: 'Mở bản ghi', Icon: ExternalLink, disabled: busy, onSelect: onOpen }] : []),
  ];
  return <li className="group relative flex items-center gap-2 rounded-lg p-2.5 hover:bg-surface">
    <button type="button" disabled={busy} onClick={onOpen} aria-label={item.title}
      className="flex min-w-0 flex-1 items-start gap-3 rounded-md text-left disabled:opacity-60">
      <span className={'grid size-12 shrink-0 place-items-center rounded-full ' + (unread ? 'bg-primary-container text-link' : 'bg-surface-container-high text-on-surface-variant')}><Icon size={23} aria-hidden="true" /></span>
      <span className="min-w-0 flex-1">
        <span className={'line-clamp-3 text-sm wrap-anywhere ' + (unread ? 'text-on-surface' : 'text-on-surface-variant')}>
          <span className={unread ? 'font-bold' : 'font-medium'}>{item.title}</span>{item.body && <span> · {item.body}</span>}
        </span>
        <time dateTime={item.createdAt} title={formatDateTime(item.createdAt)} className={'mt-1 block text-xs ' + (unread ? 'font-semibold text-link' : 'text-on-surface-variant')}>{relativeTime(item.createdAt, now)}</time>
      </span>
    </button>
    {actions.length ? <NotificationMenu row label={`Tùy chọn: ${item.title}`} actions={actions} /> : <span aria-hidden="true" className="w-8 shrink-0" />}
    <span className="flex w-3 shrink-0 justify-center">{unread && <span className="size-2.5 rounded-full bg-primary" role="img" aria-label="Chưa đọc" />}</span>
  </li>;
}
