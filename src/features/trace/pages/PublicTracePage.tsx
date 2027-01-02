import { useEffect, useId, useRef, useState } from 'react';
import { Box, CircleHelp, ScanLine } from 'lucide-react';
import { useParams } from 'react-router-dom';
import { parseApiError } from '@core/api/problem';
import { useUiStore } from '@core/ui/ui.store';
import { Button, LoadingSpinner, MediaThumbnail } from '@shared/components';
import { formatDateTime } from '@shared/utils/format';
import { publicProductImageUrl, publicTraceError, usePublicTrace, validTraceToken } from '../api/publicTrace.api';
import { TraceParticipants, TraceSections } from '../components/TraceSections';
import { QrScanner } from '../components/QrScanner';
import type { TraceSection } from '../types';

const sections = [['overview', 'Thông tin sản phẩm'], ['transportation', 'Hành trình vận chuyển'], ['certificates', 'Chứng nhận']] as const;
export function PublicTracePage() {
  const { token = '' } = useParams();
  return <TracePage key={token} token={token} />;
}
function TracePage({ token }: { token: string }) {
  const query = usePublicTrace(token), [section, setSection] = useState<TraceSection>('overview'), trace = query.data;
  const [scanning, setScanning] = useState(false);
  const uid = useId(), tabButtons = useRef(new Map<TraceSection, HTMLButtonElement>());
  const missing = !validTraceToken(token) || parseApiError(query.error).status === 404;
  useEffect(() => { if (query.error && parseApiError(query.error).status !== 404) useUiStore.getState().toastError(publicTraceError(query.error)); }, [query.error]);
  return <div className="min-h-screen bg-surface">
    <header className="bg-inverse-surface text-white"><div className="mx-auto flex min-h-18 max-w-6xl flex-wrap items-center justify-between gap-3 px-4 py-4 sm:px-6"><span className="inline-flex items-center gap-2 font-bold"><Box size={24} className="text-primary" aria-hidden="true" />Supply Trace</span><button type="button" onClick={() => setScanning(true)} className="inline-flex min-h-11 items-center gap-2 rounded-md px-2 text-sm hover:bg-sidebar-hover"><ScanLine size={20} aria-hidden="true" />Quét mã khác</button></div></header>
    <main className="mx-auto max-w-6xl space-y-6 px-4 py-6 sm:px-6 sm:py-8">
      {missing || query.isError ? <section className="mx-auto max-w-xl space-y-5 rounded-md border border-outline-variant bg-white p-6 text-center"><CircleHelp size={44} className="mx-auto text-link" aria-hidden="true" /><h1 className="text-2xl font-bold">{missing ? 'Mã truy xuất chưa khả dụng' : 'Chưa tải được thông tin truy xuất'}</h1><p className="text-sm text-on-surface-variant">{missing ? 'Mã không tồn tại hoặc đang tạm ngừng công bố. Hãy kiểm tra lại mã trên tem.' : publicTraceError(query.error)}</p>
        {validTraceToken(token) && <Button variant="secondary" loading={query.isFetching} onClick={() => void query.refetch()}>Thử lại</Button>}
      </section> : query.isPending || !trace ? <LoadingSpinner label="Đang tải thông tin truy xuất..." /> : <>
        <div className="flex flex-wrap items-center gap-4 sm:gap-5">
          {trace.names.hasProductImage && (
            <MediaThumbnail
              src={publicProductImageUrl(trace.token)}
              alt={trace.names.workspaceProductName || trace.names.supplierProductName || trace.history.product.nameAtPublication || 'Sản phẩm'}
              fallbackIcon="product"
              className="size-24! rounded-lg! sm:size-28!"
            />
          )}
          <div className="min-w-0 flex-1">
            <h1 className="text-2xl font-bold wrap-anywhere sm:text-3xl">{trace.names.workspaceProductName || trace.names.supplierProductName || trace.history.product.nameAtPublication || 'Thông tin lô hàng'}</h1>
            <p className="mt-2 text-sm text-on-surface-variant">Lô {trace.history.batchCode} • Công bố {formatDateTime(trace.publishedAt)} • Bản {String(trace.revisionNumber).padStart(2, '0')}</p>
          </div>
        </div>
        <TraceParticipants trace={trace} />
        <nav role="tablist" aria-label="Nội dung truy xuất" className="grid grid-cols-1 gap-2 sm:grid-cols-3">{sections.map(([id, label], index) => <Button key={id} role="tab" id={uid + '-tab-' + id} aria-controls={uid + '-panel-' + id}
          ref={(element) => { if (element) tabButtons.current.set(id, element); else tabButtons.current.delete(id); }}
          variant={section === id ? 'primary' : 'secondary'} aria-selected={section === id} tabIndex={section === id ? 0 : -1} onClick={() => setSection(id)} onKeyDown={(event) => {
            const count = sections.length;
            const next = event.key === 'ArrowRight' ? (index + 1) % count : event.key === 'ArrowLeft' ? (index + count - 1) % count : event.key === 'Home' ? 0 : event.key === 'End' ? count - 1 : null;
            if (next !== null) { event.preventDefault(); const target = sections[next][0]; setSection(target); tabButtons.current.get(target)?.focus(); }
          }}>{label}</Button>)}</nav>
        {sections.map(([id]) => <div key={id} role="tabpanel" id={uid + '-panel-' + id} aria-labelledby={uid + '-tab-' + id} hidden={section !== id} tabIndex={0}>{section === id && <TraceSections trace={trace} section={id} />}</div>)}
        <p className="text-xs text-on-surface-variant">Tên sản phẩm và đơn vị theo thông tin hiện tại. Sản xuất và hành trình theo bản công bố; trạng thái thu hồi chứng nhận được cập nhật.</p>
      </>}
    </main>
    <footer className="mx-auto max-w-6xl px-4 py-6 text-xs text-on-surface-variant sm:px-6">Supply Trace • Thông tin truy xuất nguồn gốc công khai</footer>
    {scanning && <QrScanner onClose={() => setScanning(false)} />}
  </div>;
}
