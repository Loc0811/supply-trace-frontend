import { getSessionVersion } from '@core/api/tokens';
import { useUiStore } from '@core/ui/ui.store';
import { Button, ConfirmModal, Table, type TableColumn } from '@shared/components';
import { IconButton } from '@shared/components/IconButton';
import { formatDateTime } from '@shared/utils/format';
import { useIsMutating } from '@tanstack/react-query';
import { ArrowDown, ArrowUp, Eye, GripVertical, Trash2 } from 'lucide-react';
import { useEffect, useRef, useState, type ComponentProps } from 'react';
import { tripError, useTripCommand, useTripStopOrder } from '../api/trips.api';
import type { TripCargo, TripScope, TripStop, TripView } from '../types';
import { AddStopDialog, StopCargoDialog } from './TripManifestEditor';

function cargoSummary(cargo: TripCargo[]) {
  if (!cargo.length) return 'Chưa có lô';
  const milli = cargo.reduce((sum, c) => {
    const [whole, fraction = ''] = String(c.transportWeightKg).split('.');
    return sum + BigInt(whole) * 1000n + BigInt(fraction.padEnd(3, '0'));
  }, 0n);
  const fraction = (milli % 1000n).toString().padStart(3, '0').replace(/0+$/, '');
  const kg = new Intl.NumberFormat('vi-VN').format(milli / 1000n) + (fraction ? ',' + fraction : '');
  return `${cargo.length} lô • ${kg} kg`;
}

export function TripStopsPanel({ scope, trip, fetching = false }: { scope: TripScope; trip: TripView; fetching?: boolean }) {
  const id = trip.id;
  const [addingStop, setAddingStop] = useState(false), [cargoStopId, setCargoStopId] = useState<string | null>(null);
  const [removingStopId, setRemovingStopId] = useState<string | null>(null), mutation = useTripCommand(scope);
  const order = useTripStopOrder(scope, id), ordering = useRef(false);
  const orderButtons = useRef(new Map<string, HTMLButtonElement>()), pendingFocus = useRef<{ stopId: string; offset: number } | null>(null);
  const pendingCommands = useIsMutating({ mutationKey: ['company', scope.companyId, 'transport'] });
  const [draggingId, setDraggingId] = useState<string | null>(null), [overId, setOverId] = useState<string | null>(null);
  const canEdit = !!trip && scope.kind === 'ops' && trip.organizerCompanyId === scope.companyId && trip.status === 'DRAFT';
  const stops = [...(trip?.stops ?? [])].sort((a, b) => a.sequenceNumber - b.sequenceNumber);
  const busy = pendingCommands > 0 || fetching, canReorder = canEdit && stops.length > 1 && !busy;
  const removingCargoCount = trip?.cargo.filter((c) => c.stopId === removingStopId).length ?? 0;
  useEffect(() => {
    if (busy || !pendingFocus.current) return;
    const { stopId, offset } = pendingFocus.current; pendingFocus.current = null;
    const preferred = orderButtons.current.get(stopId + ':' + offset), fallback = orderButtons.current.get(stopId + ':' + -offset);
    const target = preferred && !preferred.disabled ? preferred : fallback;
    if (target?.isConnected && !target.disabled) target.focus();
  }, [busy]);
  const moveStop = (from: number, to: number, focusOffset?: number) => {
    setDraggingId(null); setOverId(null);
    if (!canReorder || ordering.current || from === to || from < 0 || to < 0 || from >= stops.length || to >= stops.length) return;
    const stopIds = stops.map((s) => s.id), [moved] = stopIds.splice(from, 1);
    if (focusOffset) pendingFocus.current = { stopId: moved, offset: focusOffset };
    stopIds.splice(to, 0, moved); ordering.current = true;
    order.mutate({ stopIds, session: getSessionVersion() }, { onSettled: () => { ordering.current = false; } });
  };
  const stopRow = (s: TripStop, index: number): ComponentProps<'tr'> => ({
    draggable: canReorder,
    className: [canReorder ? 'cursor-grab active:cursor-grabbing' : '', draggingId === s.id ? 'opacity-50' : '',
      overId === s.id && draggingId !== s.id ? 'bg-primary-container [&>td]:border-primary ' + (stops.findIndex((stop) => stop.id === draggingId) < index ? '[&>td]:border-b-2' : '[&>td]:border-t-2') : ''].filter(Boolean).join(' '),
    onDragStart: (event) => {
      if (!canReorder || (event.target instanceof Element && event.target.closest('button, a, input, select'))) { event.preventDefault(); return; }
      event.dataTransfer.effectAllowed = 'move'; event.dataTransfer.setData('text/plain', s.id); setDraggingId(s.id);
    },
    onDragOver: (event) => { if (canReorder && draggingId && draggingId !== s.id) { event.preventDefault(); event.dataTransfer.dropEffect = 'move'; setOverId(s.id); } },
    onDragLeave: (event) => { if (!(event.relatedTarget instanceof Node) || !event.currentTarget.contains(event.relatedTarget)) setOverId((current) => current === s.id ? null : current); },
    onDrop: (event) => { if (!canReorder || !draggingId) return; event.preventDefault(); moveStop(stops.findIndex((stop) => stop.id === draggingId), index); },
    onDragEnd: () => { setDraggingId(null); setOverId(null); },
  });
  const stopColumns: TableColumn<TripStop>[] = [
    { key: 'sequence', title: 'Thứ tự', render: (s, index) => <div className="flex items-center gap-2">
      {canEdit && stops.length > 1 && <GripVertical size={18} aria-hidden="true" className={canReorder ? 'shrink-0 text-on-surface-variant' : 'shrink-0 text-on-surface-variant/40'} />}
      <span>{s.sequenceNumber}</span>
      {canEdit && stops.length > 1 && <div className="flex gap-1">
        {[{ Icon: ArrowUp, offset: -1, label: 'lên' }, { Icon: ArrowDown, offset: 1, label: 'xuống' }].map(({ Icon, offset, label }) =>
          <button key={offset} type="button" disabled={!canReorder || index + offset < 0 || index + offset >= stops.length}
            ref={(element) => { const key = s.id + ':' + offset; if (element) orderButtons.current.set(key, element); else orderButtons.current.delete(key); }}
            aria-label={`Đưa điểm giao ${s.sequenceNumber} ${label}`} title={`Đưa điểm giao ${s.sequenceNumber} ${label}`}
            className="grid size-9 shrink-0 place-items-center rounded-md border border-outline-variant text-on-surface-variant enabled:cursor-pointer enabled:hover:bg-primary-container focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary disabled:opacity-40"
            onClick={() => moveStop(index, index + offset, offset)}><Icon size={16} aria-hidden="true" /></button>)}
      </div>}
    </div> },
    { key: 'destination', title: 'Điểm giao', className: 'min-w-48', render: (s) => <div className="max-w-80 wrap-anywhere"><strong>{s.destinationSnapshot.name ?? 'Điểm giao'}</strong>
      <p className="mt-1 text-sm text-on-surface-variant">{s.destinationSnapshot.address ?? 'Chưa có địa chỉ'}</p></div> },
    { key: 'cargo', title: 'Lô hàng', className: 'whitespace-nowrap', render: (s) => cargoSummary(trip?.cargo.filter((c) => c.stopId === s.id) ?? []) },
    { key: 'status', title: 'Trạng thái', className: 'whitespace-nowrap', render: (s) => ({ PENDING: 'Chờ giao', ARRIVED: 'Đã đến', COMPLETED: 'Hoàn tất', CANCELLED: 'Đã hủy' }[s.status] ?? s.status) },
    { key: 'arrived', title: 'Đã đến lúc', className: 'whitespace-nowrap', render: (s) => formatDateTime(s.arrivedAt) },
    { key: 'actions', title: 'Thao tác', render: (s) => <div className="flex flex-wrap gap-2">
      <IconButton label={canEdit ? 'Xem / Thêm lô' : 'Xem lô'} variant={'neutral'} disabled={busy} onClick={() => setCargoStopId(s.id)}><Eye aria-hidden="true" /></IconButton>
      {canEdit && <IconButton label={"Xóa điểm giao"} variant={'danger'} disabled={busy} onClick={() => setRemovingStopId(s.id)}><Trash2 aria-hidden="true" /></IconButton>}
    </div> },
  ];
  return <>
      <section className="mt-6 overflow-hidden rounded-md border border-outline-variant bg-white">
        <header className="flex flex-wrap items-center justify-between gap-3 p-5"><div><h2 className="text-lg font-semibold">Điểm giao</h2>
          {canEdit && stops.length > 1 && <p className="mt-2 text-sm text-on-surface-variant">Kéo thả hoặc dùng nút lên/xuống để ưu tiên điểm giao trước.</p>}
          <p role="status" className="sr-only">{order.isPending ? 'Đang lưu thứ tự điểm giao...' : ''}</p>
          </div>{canEdit && <Button disabled={busy} onClick={() => setAddingStop(true)}>Thêm điểm giao</Button>}
        </header>
        <Table caption="Điểm giao trong phạm vi được xem" columns={stopColumns} dataSource={stops} rowKey={(s) => s.id} onRow={stopRow} emptyText="Chưa có điểm giao." /></section>
      {addingStop && canEdit && <AddStopDialog scope={scope} trip={trip} onClose={() => setAddingStop(false)} />}
      {cargoStopId && <StopCargoDialog key={cargoStopId} scope={scope} trip={trip} stopId={cargoStopId} onClose={() => setCargoStopId(null)} />}
      <ConfirmModal isOpen={!!removingStopId && canEdit} title="Xóa điểm giao?" confirmLabel="Xóa điểm giao" isPending={mutation.isPending}
        description={removingCargoCount > 0
          ? `Điểm giao này đang gắn ${removingCargoCount} lô hàng. Xóa điểm giao sẽ tự động gỡ toàn bộ ${removingCargoCount} lô về trạng thái Sẵn sàng.`
          : 'Điểm giao sẽ được xóa khỏi chuyến.'}
        onClose={() => setRemovingStopId(null)} onConfirm={() => {
          if (!removingStopId || mutation.isPending || !canEdit || !trip.stops.some((s) => s.id === removingStopId)) return;
          mutation.mutate({ id: trip.id, suffix: 'stops/' + encodeURIComponent(removingStopId), method: 'DELETE', successMessage: 'Đã xóa điểm giao.' }, {
            onSettled: (_, e, __, session) => { if (session !== getSessionVersion()) return; setRemovingStopId(null); if (e) useUiStore.getState().toastError(tripError(e)); },
          });
        }} />
  </>;
}
