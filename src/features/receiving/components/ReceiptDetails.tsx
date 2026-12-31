import { useEffect, useRef, useState } from 'react';
import { getSessionVersion } from '@core/api/tokens';
import { getCompanyFileDownloadUrl } from '@core/api/upload';
import { parseApiError } from '@core/api/problem';
import { useUiStore } from '@core/ui/ui.store';
import { Button, LoadingSpinner } from '@shared/components';
import { formatDateTime, formatQuantity } from '@shared/utils/format';
import { useReceipt, useReceivingError } from '../api/receiving.api';
import type { ReceivingScope } from '../types';
import { ReceiptDialog } from './ReceiptForm';

export function ReceiptDetails({ scope, id, unitCode, onClose }: { scope: ReceivingScope; id: string; unitCode?: string; onClose: () => void }) {
  const query = useReceipt(scope, id); useReceivingError(query.error);
  const r = query.data;
  return <ReceiptDialog title="Chi tiết phiếu nhận" onClose={onClose}>
    <div className="space-y-5 p-5">{query.isPending ? <LoadingSpinner label="Đang tải phiếu nhận..." /> : query.isError || !r ? <>
      <p className="text-sm text-on-surface-variant">{parseApiError(query.error).status === 403 ? 'Bạn không có quyền xem phiếu này.' : 'Chưa tải được phiếu nhận.'}</p>{![403, 404].includes(parseApiError(query.error).status) && <Button variant="secondary" onClick={() => void query.refetch()}>Thử lại</Button>}
    </> : <>
      <p className="text-xs font-semibold text-link">Đã khóa • Không thể sửa hoặc xóa</p>
      <dl className="grid gap-5 text-sm sm:grid-cols-2">{[['Mã phiếu', r.id], ['Mã lô', r.batchId], ['Dự kiến', formatQuantity(r.expectedQuantity, unitCode)], ['Đã nhận', formatQuantity(r.receivedQuantity, unitCode)], ['Thiếu', formatQuantity(r.shortageQuantity, unitCode)], ['Thời gian nhận', formatDateTime(r.receivedAt)], ['Người nhận', r.receivedBy]].map(([label, value]) => <div key={label} className="min-w-0"><dt className="text-on-surface-variant">{label}</dt><dd className="mt-2 font-semibold wrap-anywhere">{value}</dd></div>)}</dl>
      {r.receivedQuantity === 0 && <p className="text-sm text-error">Từ chối toàn bộ lô • Không có dòng nhập kho.</p>}
      {r.note && <p className="whitespace-pre-wrap text-sm wrap-anywhere">{r.note}</p>}
      <section className="space-y-3 border-t border-outline-variant pt-5"><h3 className="font-semibold">Ảnh POD • {r.podFileIds.length} ảnh</h3><div className="grid gap-4 sm:grid-cols-2">{r.podFileIds.map((fileId, index) => <PodImage key={fileId} companyId={scope.companyId} fileId={fileId} index={index} />)}</div></section>
    </>}</div>
    <footer className="border-t border-outline-variant p-5"><Button variant="secondary" onClick={onClose}>Đóng</Button></footer>
  </ReceiptDialog>;
}
function PodImage({ companyId, fileId, index }: { companyId: string; fileId: string; index: number }) {
  const [url, setUrl] = useState(''), [loading, setLoading] = useState(false), [failed, setFailed] = useState(false), mounted = useRef(true);
  useEffect(() => { mounted.current = true; return () => { mounted.current = false; }; }, []);
  return <div className="space-y-3 rounded-md border border-outline-variant p-3">
    <Button variant="secondary" loading={loading} onClick={async () => {
      if (loading) return;
      const session = getSessionVersion(); setLoading(true); setFailed(false); setUrl('');
      try { const value = await getCompanyFileDownloadUrl(companyId, fileId), safe = new URL(value.downloadUrl);
        if (!['http:', 'https:'].includes(safe.protocol)) throw new Error('Invalid file URL');
        if (mounted.current && session === getSessionVersion()) setUrl(safe.href);
      } catch (e) { if (mounted.current && session === getSessionVersion()) { setFailed(true); useUiStore.getState().toastError(parseApiError(e).status === 403 ? 'Bạn không có quyền xem ảnh POD này.' : 'Chưa mở được ảnh POD. Vui lòng thử lại.'); } }
      finally { if (mounted.current && session === getSessionVersion()) setLoading(false); }
    }}>{url || failed ? 'Tải lại ảnh POD ' : 'Xem ảnh POD '}{index + 1}</Button>
    {url && <><img src={url} alt={'Minh chứng giao nhận ' + (index + 1)} referrerPolicy="no-referrer" className="max-h-72 w-full rounded object-contain" onError={() => { setUrl(''); setFailed(true); useUiStore.getState().toastError('Ảnh POD chưa tải được hoặc liên kết đã hết hạn. Hãy tải lại ảnh.'); }} /><a href={url} target="_blank" rel="noopener noreferrer" className="inline-block text-sm text-link underline">Mở ảnh gốc</a></>}
    {failed && <p className="text-xs text-on-surface-variant">Chưa xem được ảnh này.</p>}
  </div>;
}
