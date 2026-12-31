import { formatDateTime } from '@shared/utils/format';
import type { TripEvent } from '../types';

const labels: Record<string, string> = { DEPARTED: 'Đã lấy hàng và khởi hành', STOP_ARRIVED: 'Đã đến điểm giao', PROVINCE_ENTERED: 'Đã vào tỉnh/thành', DRIVER_CHANGED: 'Đã đổi xe hoặc tài xế', STOP_COMPLETED: 'Hoàn tất điểm giao', COMPLETED: 'Hoàn tất chuyến', TRIP_COMPLETED: 'Hoàn tất chuyến', GOODS_RECEIVED: 'Đã xác nhận nhận hàng' };
export function TripTimeline({ events }: { events: TripEvent[] }) {
  return events.length ? <ol className="px-5 pb-5">{events.map((e) => <li key={e.id} className="relative ml-2 border-l border-outline-variant pb-6 pl-6 last:border-transparent last:pb-0">
    <span className="absolute top-1 -left-1.5 size-3 rounded-full border-2 border-white bg-primary" aria-hidden="true" />
    <p className="font-semibold">{labels[e.eventType] ?? e.description ?? 'Sự kiện chuyến'}</p><p className="mt-1 text-sm text-on-surface-variant">{formatDateTime(e.occurredAt)}</p>
    {e.areaName && <p className="mt-2 text-sm">{e.areaName}</p>}
  </li>)}</ol> : <p className="px-5 pb-5 text-sm text-on-surface-variant">Chưa có sự kiện.</p>;
}
