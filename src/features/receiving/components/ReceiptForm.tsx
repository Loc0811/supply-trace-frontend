import { useEffect, useId, useRef, useState, type ReactNode } from 'react';
import { useForm } from 'react-hook-form';
import { getSessionVersion } from '@core/api/tokens';
import { createIdempotencyKey } from '@core/api/idempotency';
import { uploadCompanyFile } from '@core/api/upload';
import { parseApiError } from '@core/api/problem';
import { useUiStore } from '@core/ui/ui.store';
import { Button, ConfirmModal, Input } from '@shared/components';
import { formatQuantity } from '@shared/utils/format';
import type { BatchView } from '@features/batches';
import { useConfirmReceipt, quantityMilli, receivingError } from '../api/receiving.api';
import type { ReceivingScope } from '../types';

export function ReceiptDialog({ title, busy = false, onClose, children }: { title: string; busy?: boolean; onClose: () => void; children: ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null), id = useId();
  useEffect(() => { const d = ref.current, previous = document.activeElement instanceof HTMLElement ? document.activeElement : null; if (d && !d.open) d.showModal();
    return () => { if (d?.open) d.close(); if (previous?.isConnected) previous.focus(); }; }, []);
  return <dialog ref={ref} aria-labelledby={id} aria-busy={busy} className="m-auto max-h-[calc(100svh-2rem)] w-[calc(100%-2rem)] max-w-3xl overflow-y-auto rounded-md border border-outline-variant bg-white p-0 text-on-surface shadow-2xl backdrop:bg-inverse-surface/40"
    onCancel={(e) => { if (e.target !== e.currentTarget) return; e.preventDefault(); if (!busy) onClose(); }} onClick={(e) => { if (busy || e.target !== e.currentTarget) return; const r = e.currentTarget.getBoundingClientRect(); if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom) onClose(); }}>
    <h2 id={id} className="border-b border-outline-variant p-5 text-2xl font-bold">{title}</h2>{children}
  </dialog>;
}
interface PodFile { localId: string; file: File; url: string; fileId?: string }
async function validImage(file: File) {
  if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type) || !file.size || file.size > 5 * 1024 * 1024 || file.name.length > 255) return false;
  const b = new Uint8Array(await file.slice(0, 12).arrayBuffer());
  return file.type === 'image/jpeg' ? b[0] === 255 && b[1] === 216 && b[2] === 255 : file.type === 'image/png' ? [137, 80, 78, 71, 13, 10, 26, 10].every((v, i) => b[i] === v) : String.fromCharCode(...b.slice(0, 4)) === 'RIFF' && String.fromCharCode(...b.slice(8, 12)) === 'WEBP';
}
export function ReceiptForm({ scope, batch, unit, onClose }: { scope: ReceivingScope; batch: BatchView; unit?: { code: string; allowsFraction: boolean }; onClose: () => void }) {
  const mutation = useConfirmReceipt(scope), [files, setFiles] = useState<PodFile[]>([]), [fileError, setFileError] = useState(''), [working, setWorking] = useState(false), [confirm, setConfirm] = useState(false);
  const urls = useRef(new Set<string>()), mounted = useRef(true), attempt = useRef<{ body: string; key: string } | null>(null);
  useEffect(() => { mounted.current = true; const currentUrls = urls.current; return () => { mounted.current = false; currentUrls.forEach((url) => URL.revokeObjectURL(url)); }; }, []);
  const form = useForm({ defaultValues: { quantity: String(batch.preparedQuantity ?? ''), note: '' } });
  const expected = quantityMilli(batch.preparedQuantity), received = quantityMilli(form.watch('quantity')), busy = working || mutation.isPending;
  const validate = (value: string) => { const n = quantityMilli(value); return n !== null && expected !== null && n <= expected && (unit?.allowsFraction !== false || n % 1000n === 0n) || 'Nhập số lượng từ 0 đến lượng chuẩn bị, đúng đơn vị tính và tối đa 3 số thập phân.'; };
  return <ReceiptDialog title={'Lập phiếu nhận • ' + batch.code} busy={busy} onClose={onClose}>
    <form noValidate onSubmit={form.handleSubmit(() => { if (busy) return; if (!files.length) { setFileError('Đính kèm ít nhất một ảnh POD.'); return; } setConfirm(true); })}>
      <fieldset disabled={busy} className="space-y-5 p-5"><p className="text-sm text-on-surface-variant">Lượng chuẩn bị • {formatQuantity(batch.preparedQuantity, unit?.code)}</p>
        <Input label="Số lượng thực nhận" required inputMode="decimal" {...form.register('quantity', { validate })} error={form.formState.errors.quantity?.message} />
        {received === 0n && <p role="status" className="text-sm text-error">Nhận 0 nghĩa là từ chối toàn bộ lô. Không phát sinh nhập kho.</p>}
        {received !== null && expected !== null && received > 0n && received < expected && <p role="status" className="text-sm text-link">Số lượng thực nhận ít hơn lượng chuẩn bị. Phiếu sẽ ghi nhận nhận thiếu.</p>}
        {received !== null && expected !== null && received <= expected && <dl className="grid gap-3 rounded-md border border-outline-variant bg-primary-container p-4 text-sm sm:grid-cols-3">
          <div><dt>Dự kiến</dt><dd className="mt-1 font-semibold">{formatQuantity(batch.preparedQuantity, unit?.code)}</dd></div>
          <div><dt>Lượng ghi vào sổ nhập</dt><dd className="mt-1 font-semibold">{formatQuantity(Number(received) / 1000, unit?.code)}</dd></div>
          <div><dt>Thiếu</dt><dd className="mt-1 font-semibold">{formatQuantity(Number(expected - received) / 1000, unit?.code)}</dd></div>
        </dl>}
        <Input label="Ghi chú nhận hàng" maxLength={4000} {...form.register('note', { maxLength: { value: 4000, message: 'Ghi chú tối đa 4000 ký tự.' } })} error={form.formState.errors.note?.message} />
        <label className="block text-sm font-semibold">Ảnh POD (1–10 ảnh)<input aria-label="Ảnh POD" type="file" accept="image/jpeg,image/png,image/webp" multiple className="mt-2 block w-full rounded-md border border-outline-variant p-3 font-normal" onChange={async (e) => {
          const incoming = Array.from(e.currentTarget.files ?? []); e.currentTarget.value = ''; if (!incoming.length) return;
          if (files.length + incoming.length > 10) { setFileError('Chỉ được đính kèm tối đa 10 ảnh POD.'); return; }
          const session = getSessionVersion(); setWorking(true);
          try { if (!(await Promise.all(incoming.map(validImage))).every(Boolean)) { setFileError('Ảnh phải là JPEG, PNG hoặc WebP đúng định dạng, tối đa 5 MB và tên không quá 255 ký tự.'); return; }
            if (!mounted.current || session !== getSessionVersion()) return;
            const added = incoming.map((file) => { const url = URL.createObjectURL(file); urls.current.add(url); return { localId: crypto.randomUUID(), file, url }; });
            setFiles((old) => [...old, ...added]); setFileError('');
          } catch { if (mounted.current && session === getSessionVersion()) setFileError('Chưa đọc được ảnh. Hãy chọn lại tệp.'); }
          finally { if (mounted.current && session === getSessionVersion()) setWorking(false); }
        }} /></label>
        {fileError && <p role="alert" className="text-sm text-error">{fileError}</p>}
        <ul className="grid gap-3 sm:grid-cols-3">{files.map((f) => <li key={f.localId} className="min-w-0 space-y-2 rounded-md border border-outline-variant p-3"><img src={f.url} alt={f.file.name} className="h-24 w-full rounded object-contain" /><p className="text-xs wrap-anywhere">{f.file.name}{f.fileId ? ' • Đã xác minh' : ''}</p><Button variant="secondary" onClick={() => { URL.revokeObjectURL(f.url); urls.current.delete(f.url); setFiles((all) => all.filter((v) => v.localId !== f.localId)); }}>Bỏ ảnh</Button></li>)}</ul>
        <p className="text-sm text-on-surface-variant">Phiếu nhận đã chốt không thể sửa hoặc xóa.</p>
      </fieldset>
      <footer className="flex flex-wrap justify-between gap-3 border-t border-outline-variant p-5"><Button variant="secondary" disabled={busy} onClick={onClose}>Hủy</Button><Button type="submit" loading={busy}>Chốt phiếu nhận</Button></footer>
    </form>
    <ConfirmModal isOpen={confirm} title={received === 0n ? 'Từ chối toàn bộ lô?' : 'Chốt phiếu nhận hàng?'} description={'Thực nhận ' + form.getValues('quantity') + (unit ? ' ' + unit.code : '') + '. Phiếu được lưu bất biến và không thể sửa sau khi xác nhận.'} confirmLabel="Xác nhận nhận hàng" variant={received === 0n ? 'danger' : 'primary'} isPending={busy} onClose={() => setConfirm(false)} onConfirm={async () => {
      if (busy || validate(form.getValues('quantity')) !== true || !files.length) return;
      const session = getSessionVersion(); setWorking(true);
      try {
        const ids: string[] = [];
        for (const f of files) {
          let id = f.fileId;
          if (!id) { const saved = await uploadCompanyFile(scope.companyId, f.file); if (!mounted.current || session !== getSessionVersion()) return;
            if (saved.status !== 'AVAILABLE' || !saved.verifiedAt) throw new Error('Ảnh chưa được xác minh.'); id = saved.id; setFiles((old) => old.map((v) => v.localId === f.localId ? { ...v, fileId: id } : v)); }
          ids.push(id);
        }
        if (!mounted.current || session !== getSessionVersion()) return;
        const payload = { receivedQuantity: form.getValues('quantity').trim().replace(',', '.'), podFileIds: [...new Set(ids)].sort(), ...(form.getValues('note').trim() ? { note: form.getValues('note').trim() } : {}) }, body = JSON.stringify(payload);
        if (attempt.current?.body !== body) attempt.current = { body, key: createIdempotencyKey('receipt') };
        await mutation.mutateAsync({ batchId: batch.id, payload, key: attempt.current.key });
        if (mounted.current && session === getSessionVersion()) { useUiStore.getState().toastSuccess(received === 0n ? 'Đã ghi nhận từ chối toàn bộ lô.' : 'Đã chốt phiếu nhận và ghi nhận nhập kho.'); onClose(); }
      } catch (e) {
        if (!mounted.current || session !== getSessionVersion()) return;
        const p = parseApiError(e);
        if (p.status === 400) { if (p.fieldErrors.podFileIds) setFileError('Kiểm tra ảnh POD đã xác minh.'); else form.setError(p.fieldErrors.note ? 'note' : 'quantity', { message: 'Kiểm tra lại thông tin nhận hàng.' }, { shouldFocus: true }); }
        else useUiStore.getState().toastError(receivingError(e));
      } finally { if (mounted.current && session === getSessionVersion()) { setWorking(false); setConfirm(false); } }
    }} />
  </ReceiptDialog>;
}
