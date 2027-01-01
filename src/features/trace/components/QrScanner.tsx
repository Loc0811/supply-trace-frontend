import { useEffect, useId, useRef, useState } from 'react';
import { Camera, X } from 'lucide-react';
import { useQueryClient } from '@tanstack/react-query';
import { useLocation, useNavigate } from 'react-router-dom';
import type { Html5Qrcode } from 'html5-qrcode';
import { useUiStore } from '@core/ui/ui.store';
import { Button, Input } from '@shared/components';
import { traceTokenFromInput } from '../api/publicTrace.api';

interface CameraRun { reader: Html5Qrcode; host: HTMLDivElement; started: Promise<unknown>; stop: () => Promise<void>; cancelled: boolean; cleanup?: Promise<void> }
function stopTracks(host: HTMLElement) {
  host.querySelectorAll('video').forEach((video) => {
    const stream = video.srcObject;
    if (stream instanceof MediaStream) stream.getTracks().forEach((track) => track.stop());
  });
}
function disposeCamera(run: CameraRun) {
  if (run.cleanup) return run.cleanup;
  run.cancelled = true;
  // Keep the library's host alive while a pending permission/start settles.
  run.host.className = 'pointer-events-none fixed top-0 -left-[10000px] w-80 opacity-0';
  run.host.setAttribute('aria-hidden', 'true'); document.body.appendChild(run.host);
  run.cleanup = run.started.catch(() => {}).then(async () => {
    const video = run.host.querySelector('video');
    if (video && !run.reader.isScanning && video.srcObject) await new Promise<void>((resolve) => {
      const finish = () => { clearTimeout(timer); video.removeEventListener('playing', finish); video.removeEventListener('error', finish); resolve(); };
      const timer = setTimeout(finish, 1500);
      video.addEventListener('playing', finish, { once: true }); video.addEventListener('error', finish, { once: true });
    });
    try { await run.stop(); } catch { /* Tracks are also stopped directly below. */ }
    finally { stopTracks(run.host); try { run.reader.clear(); } catch { /* Start may have failed before initialization. */ } run.host.remove(); }
  });
  return run.cleanup;
}

export function QrScanner({ onClose }: { onClose: () => void }) {
  const navigate = useNavigate(), location = useLocation(), uid = useId();
  const client = useQueryClient();
  const dialog = useRef<HTMLDialogElement>(null), slot = useRef<HTMLDivElement>(null), camera = useRef<CameraRun | null>(null);
  const mounted = useRef(false), generation = useRef(0), navigating = useRef(false), lastInvalid = useRef('');
  const openedAt = useRef(location.key), close = useRef(onClose); close.current = onClose;
  const [input, setInput] = useState(''), [error, setError] = useState(''), [phase, setPhase] = useState<'off' | 'starting' | 'running' | 'stopping'>('off');
  const release = () => { generation.current++; const run = camera.current; camera.current = null; return run ? disposeCamera(run) : Promise.resolve(); };
  useEffect(() => {
    mounted.current = true; const previous = document.activeElement instanceof HTMLElement ? document.activeElement : null, modal = dialog.current;
    if (modal && !modal.open) modal.showModal();
    return () => { mounted.current = false; void release(); if (modal?.open) modal.close(); if (previous?.isConnected) previous.focus(); };
  }, []);
  useEffect(() => { if (openedAt.current !== location.key) close.current(); }, [location.key]);
  const openTrace = (value: string) => {
    if (navigating.current) return;
    const token = traceTokenFromInput(value);
    if (!token) { if (lastInvalid.current !== value) { setError('Nhập token hợp lệ gồm 32–100 ký tự chữ, số, dấu gạch dưới hoặc gạch ngang, hoặc URL /trace/token.'); lastInvalid.current = value; } return; }
    navigating.current = true; void release(); void client.invalidateQueries({ queryKey: ['public-trace', token] }); close.current(); navigate('/trace/' + token);
  };
  const start = async () => {
    if (phase !== 'off') return;
    const seq = ++generation.current; setPhase('starting');
    try {
      if (!window.isSecureContext) throw new Error('INSECURE_CONTEXT');
      if (!navigator.mediaDevices?.getUserMedia) throw new Error('CAMERA_UNAVAILABLE');
      const { Html5Qrcode: Reader, Html5QrcodeSupportedFormats, Html5QrcodeScannerState } = await import('html5-qrcode');
      if (!mounted.current || seq !== generation.current || !slot.current) return;
      const host = document.createElement('div'); host.id = 'trace-camera-' + crypto.randomUUID(); slot.current.appendChild(host);
      const reader = new Reader(host.id, { formatsToSupport: [Html5QrcodeSupportedFormats.QR_CODE], verbose: false });
      const run: CameraRun = { reader, host, started: Promise.resolve(), cancelled: false, stop: async () => { const state = reader.getState(); if (state === Html5QrcodeScannerState.SCANNING || state === Html5QrcodeScannerState.PAUSED) await reader.stop(); } }; camera.current = run;
      run.started = Promise.resolve().then(() => run.cancelled ? undefined : reader.start({ facingMode: 'environment' }, { fps: 10, qrbox: (width, height) => { const size = Math.max(50, Math.min(240, Math.floor(Math.min(width, height) * 0.75))); return { width: size, height: size }; } }, (value) => { if (mounted.current && !run.cancelled && seq === generation.current) openTrace(value); }, () => {}));
      await run.started;
      if (!mounted.current || run.cancelled || seq !== generation.current) { await disposeCamera(run); return; }
      setPhase('running');
    } catch (cause) {
      if (!mounted.current || seq !== generation.current) return;
      await release(); if (!mounted.current) return; setPhase('off');
      const message = String(cause);
      useUiStore.getState().toastError(message.includes('INSECURE_CONTEXT') ? 'Cần HTTPS hoặc localhost để dùng camera. Bạn vẫn có thể nhập mã.'
        : /NotAllowed|Permission|denied/i.test(message) ? 'Quyền camera bị từ chối. Hãy cho phép camera hoặc nhập mã bên dưới.'
        : /NotFound|DevicesNotFound|CAMERA_UNAVAILABLE/i.test(message) ? 'Không tìm thấy camera phù hợp. Bạn có thể nhập token hoặc URL trên tem.' : 'Chưa mở được camera. Vui lòng thử lại hoặc nhập mã bên dưới.');
    }
  };
  return <dialog ref={dialog} aria-labelledby={uid + '-title'} aria-describedby={uid + '-description'} onCancel={(event) => { event.preventDefault(); close.current(); }} onClick={(event) => {
    if (event.target !== event.currentTarget) return;
    const rect = event.currentTarget.getBoundingClientRect();
    if (event.clientX < rect.left || event.clientX > rect.right || event.clientY < rect.top || event.clientY > rect.bottom) close.current();
  }} className="m-auto max-h-[calc(100svh-2rem)] w-[calc(100%-2rem)] max-w-lg overflow-y-auto rounded-md border border-outline-variant bg-white p-5 text-on-surface shadow-xl backdrop:bg-inverse-surface/60 sm:p-6">
    <header className="flex items-start justify-between gap-3"><h2 id={uid + '-title'} className="text-xl font-bold">Quét mã QR truy xuất</h2><button type="button" aria-label="Đóng trình quét" className="grid size-9 shrink-0 place-items-center rounded-md hover:bg-surface" onClick={() => close.current()}><X size={20} /></button></header>
    <p id={uid + '-description'} className="mt-3 text-sm text-on-surface-variant">Quét QR Supply Trace hoặc dán token/đường dẫn trên tem. Camera chỉ bật khi bạn bấm nút bên dưới.</p>
    <div ref={slot} className="my-5 overflow-hidden rounded-md [&_video]:max-w-full" />
    <div className="mb-5 flex flex-wrap items-center gap-3">{phase === 'off' ? <Button variant="secondary" onClick={() => void start()}><Camera size={18} aria-hidden="true" />Bật camera</Button>
      : <><Button variant="secondary" disabled={phase === 'stopping'} onClick={() => { setPhase('stopping'); void release().finally(() => { if (mounted.current) setPhase('off'); }); }}>Dừng camera</Button><span role="status" className="text-sm text-on-surface-variant">{phase === 'starting' ? 'Đang mở camera...' : phase === 'stopping' ? 'Đang dừng camera...' : 'Đưa mã QR vào khung hình.'}</span></>}</div>
    <form noValidate className="space-y-4 border-t border-outline-variant pt-5" onSubmit={(event) => { event.preventDefault(); openTrace(input); }}><Input label="Token hoặc URL truy xuất" value={input} onChange={(event) => { setInput(event.target.value); setError(''); lastInvalid.current = ''; }} error={error} autoComplete="off" autoFocus />
      <div className="flex flex-wrap justify-between gap-3"><Button variant="secondary" onClick={() => close.current()}>Đóng</Button><Button type="submit">Mở truy xuất</Button></div>
    </form>
  </dialog>;
}
