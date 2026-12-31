import { batchStatuses, type BatchView } from '../types';

export function BatchStatus({ status }: { status: BatchView['status'] }) {
  return <span className={'inline-block rounded px-2.5 py-1 text-xs font-medium whitespace-nowrap '
    + (status === 'READY' ? 'bg-primary-container text-link' : 'bg-surface-container-high text-on-surface-variant')}>
    {batchStatuses[status] ?? status}
  </span>;
}
