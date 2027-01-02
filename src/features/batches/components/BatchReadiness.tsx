import { useEffect, useState } from 'react';
import { getSessionVersion } from '@core/api/tokens';
import { useUiStore } from '@core/ui/ui.store';
import { useProductionCycles } from '@features/production';
import { useCertificates } from '@features/certifications';
import { Button, ConfirmModal } from '@shared/components';
import { formatQuantity } from '@shared/utils/format';
import { batchError, type useBatchOrder, useSaveBatch } from '../api/batches.api';
import type { BatchView } from '../types';

function quantityMilli(value: number | string | null | undefined): bigint | null {
  if (value == null) return null;
  const match = /^(\d+)(?:\.(\d{1,3}))?$/.exec(String(value).trim());
  return match ? BigInt(match[1]) * 1000n + BigInt((match[2] ?? '').padEnd(3, '0')) : null;
}

function formatMilli(value: bigint, unitCode?: string): string {
  const whole = new Intl.NumberFormat('vi-VN').format(value / 1000n);
  const fraction = (value % 1000n).toString().padStart(3, '0').replace(/0+$/, '');
  return whole + (fraction ? ',' + fraction : '') + (unitCode ? ' ' + unitCode : '');
}

export function BatchReadiness({ companyId, batch, unit, disabled, dirty, order, readOnly = false, onBusyChange }: {
  companyId: string; batch: BatchView; unit?: { code: string; allowsFraction: boolean }; disabled: boolean; dirty: boolean;
  order: ReturnType<typeof useBatchOrder>; readOnly?: boolean;
  onBusyChange: (busy: boolean) => void;
}) {
  const unitCode = unit?.code;
  const cycles = useProductionCycles(companyId);
  const certificates = useCertificates(companyId);
  const mutation = useSaveBatch(companyId, batch.id);
  const [confirm, setConfirm] = useState(false);
  useEffect(() => {
    onBusyChange(mutation.isPending);
    return () => onBusyChange(false);
  }, [mutation.isPending, onBusyChange]);
  const cycle = cycles.data?.find((c) => c.id === batch.productionCycleId);
  const cycleValid = !!batch.productionCycleId && (!cycles.isSuccess
    || !!cycle && cycle.status !== 'CANCELLED' && cycle.supplierProductId === batch.supplierProductId);
  const validCertIds = new Set(certificates.data?.filter((c) => c.scope === 'SUPPLY' && c.status === 'ACTIVE' && c.currentlyValid
    && c.publishedRevision?.published && c.publishedRevision.reviewStatus === 'APPROVED').map((c) => c.publishedRevision!.id));
  const certValid = !certificates.isSuccess || batch.certificateRevisionIds.every((id) => validCertIds.has(id));
  const preparedMilli = quantityMilli(batch.preparedQuantity);
  const requestedMilli = quantityMilli(order.data?.requestedQuantity);
  const maximumMilli = requestedMilli != null && requestedMilli > 0n
    ? unit?.allowsFraction === false ? ((requestedMilli * 11n) / 10n / 1000n) * 1000n : (requestedMilli * 11n) / 10n
    : null;
  const quantityValid = preparedMilli != null && preparedMilli > 0n
    && (unit?.allowsFraction !== false || preparedMilli % 1000n === 0n)
    && (!order.data || requestedMilli != null && requestedMilli > 0n
      && preparedMilli >= requestedMilli && preparedMilli * 10n <= requestedMilli * 11n);
  const canReady = batch.status === 'PREPARING' && cycleValid && certValid && quantityValid
    && !disabled && !dirty && !mutation.isPending && !order.isFetching && !cycles.isPending && !certificates.isPending;
  if (batch.status !== 'PREPARING' || readOnly) return null;

  return <section className="space-y-4 rounded-md border border-outline-variant bg-surface p-4">
    <h3 className="text-lg font-semibold">Chốt lô sẵn sàng</h3>
    <dl className="grid gap-4 text-sm sm:grid-cols-2">
      <div><dt className="text-on-surface-variant">Số lượng đặt</dt><dd className="mt-1 font-semibold">
        {order.isPending ? 'Đang tải...' : order.data ? formatQuantity(order.data.requestedQuantity, unitCode) : 'Chưa có số liệu đối chiếu'}</dd></div>
      <div><dt className="text-on-surface-variant">Đã chuẩn bị và lưu</dt><dd className="mt-1 font-semibold">{formatQuantity(batch.preparedQuantity, unitCode)}</dd></div>
      <div><dt className="text-on-surface-variant">Mức tối đa (+10% dự phòng hao hụt)</dt><dd className="mt-1 font-semibold">
        {order.isPending ? 'Đang tải...' : maximumMilli != null ? formatMilli(maximumMilli, unitCode) : 'Chưa có số liệu đối chiếu'}</dd></div>
    </dl>
    <ul className="space-y-2 text-sm text-on-surface-variant">
      <li>{cycleValid ? '✓ Đã gắn chu kỳ sản xuất' : 'Cần gắn chu kỳ đúng sản phẩm, chưa bị hủy.'}</li>
      <li>{requestedMilli != null && maximumMilli != null
        ? (quantityValid ? '✓ ' : '') + 'Số lượng chuẩn bị phải nằm từ ' + formatMilli(requestedMilli, unitCode)
          + ' đến ' + formatMilli(maximumMilli, unitCode) + ' (dự phòng hao hụt tối đa +10%).'
        : quantityValid ? 'Đã có số lượng chuẩn bị. Hệ thống sẽ đối chiếu khoảng 100%–110% số lượng đặt khi chốt.'
          : 'Cần lưu số lượng chuẩn bị lớn hơn 0.'}</li>
      <li>{certValid ? '✓ Các chứng nhận đã gắn sẽ được kiểm tra hiệu lực khi chốt' : 'Cần gỡ hoặc thay thế chứng nhận không còn hợp lệ.'}</li>
    </ul>
    {!order.isPending && !order.data && <p className="text-sm text-on-surface-variant">
      Chưa đọc được số lượng trên đơn gốc. Khi xác nhận, hệ thống vẫn kiểm tra khoảng 100%–110% số lượng đặt trước khi chốt.
      <Button variant="secondary" className="ml-2" onClick={() => void order.refetch()}>Thử lại đối chiếu</Button>
    </p>}
    {dirty && <p role="status" className="text-sm text-on-surface-variant">Lưu các thay đổi chuẩn bị lô trước khi chốt sẵn sàng.</p>}
    <Button disabled={!canReady} loading={mutation.isPending} onClick={() => setConfirm(true)}>Chốt sẵn sàng</Button>
    <ConfirmModal isOpen={confirm} title="Chốt lô sẵn sàng?" variant="primary" confirmLabel="Chốt sẵn sàng" cancelLabel="Quay lại"
      description={`Xác nhận lô ${batch.code} với ${formatQuantity(batch.preparedQuantity, unitCode)}. Sau khi chốt, chu kỳ và số lượng sẽ không thể chỉnh sửa.`}
      isPending={mutation.isPending} onClose={() => setConfirm(false)} onConfirm={() => {
        if (!canReady) return;
        mutation.mutate({ action: 'ready' }, {
          onSettled: (_, error, _input, session) => {
            if (session !== getSessionVersion()) return;
            setConfirm(false);
            if (error) useUiStore.getState().toastError(batchError(error));
            else useUiStore.getState().toastSuccess('Đã chốt lô sẵn sàng.');
          },
        });
      }} />
  </section>;
}

