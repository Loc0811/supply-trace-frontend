import { useEffect, useRef, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Box, Copy, Download, ExternalLink, QrCode } from 'lucide-react';
import { parseApiError } from '@core/api/problem';
import { createIdempotencyKey } from '@core/api/idempotency';
import { getSessionVersion } from '@core/api/tokens';
import { useUiStore } from '@core/ui/ui.store';
import { Button, ConfirmModal, Input, LoadingSpinner } from '@shared/components';
import { formatDateTime } from '@shared/utils/format';
import { fetchTraceQr, publicationError, useTracePublication, useTracePublicationMutation } from '../api/tracePublication.api';
import type { BatchView } from '../types';

function PublicationQr({ token, batchCode }: { token: string; batchCode: string }) {
  const query = useQuery({ queryKey: ['public-trace-qr', token], queryFn: ({ signal }) => fetchTraceQr(token, signal), retry: false, staleTime: 0, gcTime: 0 });
  const [url, setUrl] = useState('');
  useEffect(() => { if (!query.data) return; const next = URL.createObjectURL(query.data); setUrl(next); return () => URL.revokeObjectURL(next); }, [query.data]);
  useEffect(() => { if (query.error) useUiStore.getState().toastError(parseApiError(query.error).status === 404 ? 'Mã QR chưa được công bố hoặc đang tạm ngừng.' : 'Chưa tải được ảnh QR. Vui lòng thử lại.'); }, [query.error]);
  return <div className="flex min-w-0 flex-col items-center gap-5 text-center">
    {query.isPending ? <LoadingSpinner label="Đang tải ảnh QR..." /> : query.isError ? <><p className="text-sm text-on-surface-variant">Chưa có ảnh QR để hiển thị.</p><Button variant="secondary" onClick={() => void query.refetch()}>Tải lại ảnh QR</Button></>
      : url && <><img src={url} alt={'Mã QR truy xuất lô ' + batchCode} width={360} height={360} className="h-auto w-full max-w-90 bg-white" />
        <Button variant="secondary" onClick={() => { const a = document.createElement('a'); a.href = url; a.download = batchCode.replace(/[^\p{L}\p{N}._-]/gu, '-').slice(0, 100) + '-QR.png'; a.click(); }}><Download size={16} aria-hidden="true" />Tải PNG (360×360)</Button></>}
  </div>;
}

export function TracePublicationPanel({ companyId, workspaceId, batch }: { companyId: string; workspaceId: string; batch: BatchView }) {
  const eligible = batch.status === 'RECEIVED', query = useTracePublication(companyId, workspaceId, batch.id, eligible);
  const mutation = useTracePublicationMutation(companyId, workspaceId, batch.id), publication = query.data;
  const [confirm, setConfirm] = useState<'publish' | 'suspend' | 'resume' | null>(null), attempt = useRef<string | null>(null);
  const forbidden = parseApiError(query.error).status === 403, busy = mutation.isPending;
  useEffect(() => { if (query.error) useUiStore.getState().toastError(publicationError(query.error)); }, [query.error]);
  let publicUrl = '';
  try { const value = new URL(publication?.publicUrl ?? ''); if (['http:', 'https:'].includes(value.protocol)) publicUrl = value.href; } catch { /* No link until BE returns a valid public URL. */ }
  if (!eligible) return <section className="rounded-md border border-outline-variant bg-white p-6"><h2 className="text-lg font-semibold">{batch.code}</h2>
    <p className="mt-4 text-sm text-on-surface-variant">{batch.status === 'REJECTED_ON_DELIVERY' ? 'Lô đã bị từ chối nhận hàng (thực nhận bằng 0), không thể công bố QR.' : 'Chỉ lô đã chốt nhận hàng với số lượng dương mới được công bố QR.'}</p></section>;
  if (query.isPending) return <LoadingSpinner label="Đang tải thông tin công bố..." />;
  if (query.isError) return <section className="space-y-4 rounded-md border border-outline-variant bg-white p-6"><h2 className="text-lg font-semibold">{batch.code}</h2>
    <p className="text-sm text-on-surface-variant">{forbidden ? 'Bạn không có quyền xem hoặc quản lý công bố của lô này.' : 'Chưa tải được thông tin công bố.'}</p>
    {!forbidden && <Button variant="secondary" onClick={() => void query.refetch()}>Thử lại</Button>}</section>;
  const messages = {
    publish: publication ? 'Công bố bản mới?' : 'Công bố QR cho lô?', suspend: 'Tạm ngừng mã QR?', resume: 'Mở lại mã QR?',
  };
  return <section className="min-w-0 space-y-5 rounded-md border border-outline-variant bg-white p-5 sm:p-6">
    <header className="flex flex-wrap items-center justify-between gap-3"><h2 className="text-xl font-semibold">{publication ? 'Quản lý tem QR' : 'Kiểm tra thông tin công khai'}</h2>
      <span className="rounded-md bg-primary-container px-3 py-1 text-sm font-semibold">{publication ? publication.status === 'PUBLISHED' ? 'Đang hiển thị' : 'Tạm ngừng' : 'Chưa công bố'}</span></header>
    <div className="grid min-w-0 gap-6 xl:grid-cols-2">
      <div className="flex min-w-0 flex-col items-center gap-5 rounded-md border border-outline-variant p-5 text-center"><Box size={28} className="text-link" aria-hidden="true" /><h3 className="font-semibold">Lô {batch.code}</h3>
        {publication?.status === 'PUBLISHED' ? <PublicationQr key={publication.publicToken} token={publication.publicToken} batchCode={batch.code} /> : <div className="grid min-h-44 place-content-center justify-items-center gap-4 text-on-surface-variant"><QrCode size={64} aria-hidden="true" /><p className="text-sm">{publication ? 'Mở lại công bố để sử dụng cùng mã QR.' : 'Mã QR sẽ được cấp sau khi công bố.'}</p></div>}
      </div>
      <div className="min-w-0 space-y-5"><dl className="space-y-4 text-sm">
        {[['Lô hàng', batch.code], ['Trạng thái nhận', 'Đã nhận hàng'], ['Phiên bản', publication ? String(publication.revisionNumber).padStart(2, '0') : 'Chưa công bố'], ['Thời điểm công bố', formatDateTime(publication?.publishedAt)]].map(([label, value]) => <div key={label} className="flex flex-wrap justify-between gap-2 border-b border-outline-variant pb-4"><dt className="text-on-surface-variant">{label}</dt><dd className="font-semibold wrap-anywhere">{value}</dd></div>)}
      </dl>
        <p className="rounded-md bg-primary-container p-3 text-sm">Chỉ công khai sản phẩm, nhật ký đã duyệt, chứng nhận và hành trình tỉnh/thành. Giá, ảnh POD, GPS chi tiết và các điểm giao khác được giữ kín.</p>
        <p className="text-sm text-on-surface-variant">Tên sản phẩm và công ty hiển thị theo thông tin mới nhất. Lịch sử được giữ theo bản công bố; mã đã tạm ngừng có thể mở lại trên cùng tem.</p>
        {publication && <div className="space-y-3"><Input label="Đường dẫn công khai" readOnly value={publication.publicUrl} onFocus={(e) => e.currentTarget.select()} />
          <Button variant="secondary" disabled={busy || !publicUrl} onClick={async () => { const session = getSessionVersion(); try { await navigator.clipboard.writeText(publicUrl); if (session === getSessionVersion()) useUiStore.getState().toastSuccess('Đã sao chép đường dẫn công khai.'); } catch { if (session === getSessionVersion()) useUiStore.getState().toastError('Chưa sao chép được. Hãy chọn và sao chép đường dẫn ở ô phía trên.'); } }}><Copy size={16} aria-hidden="true" />Sao chép liên kết</Button>
        </div>}
        {publication?.status === 'PUBLISHED' && publicUrl && <a href={publicUrl} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-10 items-center gap-2 rounded-md border border-outline-variant px-4 py-2 text-sm font-semibold text-link hover:bg-surface"><ExternalLink size={16} aria-hidden="true" />Xem trang công khai</a>}
        <div className="flex flex-wrap gap-3">
          <Button disabled={busy} onClick={() => setConfirm('publish')}>{publication ? 'Công bố bản mới' : 'Công bố QR'}</Button>
          {publication && <Button variant="secondary" disabled={busy} onClick={() => setConfirm(publication.status === 'PUBLISHED' ? 'suspend' : 'resume')}>{publication.status === 'PUBLISHED' ? 'Tạm ngừng QR' : 'Mở lại QR'}</Button>}
        </div>
      </div>
    </div>
    <ConfirmModal isOpen={confirm !== null} title={confirm ? messages[confirm] : ''} description={confirm === 'suspend' ? 'Khách quét tem sẽ không xem được thông tin đến khi bạn mở lại. Mã trên tem được giữ nguyên.' : confirm === 'resume' ? 'Mở lại thông tin công khai trên mã QR hiện tại.' : 'Kiểm tra dữ liệu trước khi công bố. Chỉ lô đã nhận với số lượng dương được chấp nhận; BE sẽ tạo bản công bố và mã QR.'}
      confirmLabel="Xác nhận" variant={confirm === 'suspend' ? 'danger' : 'primary'} isPending={busy} onClose={() => setConfirm(null)} onConfirm={() => {
        if (busy || !confirm || !eligible) return;
        if (confirm === 'publish') attempt.current ??= createIdempotencyKey('publish-trace');
        mutation.mutate({ action: confirm, attemptKey: confirm === 'publish' ? attempt.current! : undefined }, {
          onSuccess: (_, variables, session) => { if (session !== getSessionVersion()) return; attempt.current = null; setConfirm(null); useUiStore.getState().toastSuccess(variables.action === 'suspend' ? 'Đã tạm ngừng QR.' : variables.action === 'resume' ? 'Đã mở lại QR.' : 'Đã công bố bản truy xuất.'); },
          onError: (error, _, session) => { if (session !== getSessionVersion()) return; setConfirm(null); useUiStore.getState().toastError(publicationError(error)); },
        });
      }} />
  </section>;
}
