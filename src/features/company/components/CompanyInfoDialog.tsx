import { useEffect, useId, useRef } from 'react';
import { Copy, X } from 'lucide-react';
import { useUiStore } from '@core/ui/ui.store';
import { Button } from '@shared/components/Button';
import { formatDateTime } from '@shared/utils/format';
import type { CompanyDiscoveryItem } from '../types';
import { CompanyBundles, CompanyJoinAction } from './CompanyDiscoveryCard';

export function CompanyInfoDialog({ company, hasCompany, onJoin, onClose }: {
  company: CompanyDiscoveryItem; hasCompany: boolean; onJoin: () => void; onClose: () => void;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  useEffect(() => {
    const dialog = ref.current!;
    const previous = document.activeElement as HTMLElement | null;
    if (!dialog.open) dialog.showModal();
    return () => { if (dialog.open) dialog.close(); if (previous?.isConnected) previous.focus(); };
  }, []);
  const copy = async () => {
    try { await navigator.clipboard.writeText(company.id); useUiStore.getState().toastSuccess('Đã sao chép mã công ty.'); }
    catch { useUiStore.getState().toastError('Chưa thể sao chép. Bạn có thể chọn và sao chép mã công ty bên dưới.'); }
  };
  return <dialog ref={ref} aria-labelledby={titleId} onCancel={(event) => { event.preventDefault(); onClose(); }}
    className="relative m-auto max-h-[calc(100dvh-32px)] w-[min(700px,calc(100vw-32px))] max-w-none overflow-y-auto rounded-md border border-outline-strong bg-surface-container-low p-6 text-on-surface backdrop:bg-inverse-surface/40 sm:p-8">
    <button type="button" aria-label="Đóng thông tin công ty" onClick={onClose} autoFocus className="absolute right-4 top-4 grid size-11 place-items-center rounded-md hover:bg-surface"><X size={20} aria-hidden="true" /></button>
    <h2 id={titleId} className="break-words pe-12 text-2xl font-bold">{company.name}</h2>
    <dl className="mt-6 grid min-w-0 gap-6 sm:grid-cols-2">
      <div className="sm:col-span-2"><dt className="text-sm text-on-surface-variant">Mã công ty (UUID)</dt><dd className="mt-2 flex flex-wrap items-center gap-3"><span className="select-all break-all font-mono text-sm">{company.id}</span><Button variant="secondary" onClick={() => void copy()} aria-label="Sao chép mã công ty"><Copy size={16} aria-hidden="true" />Sao chép</Button></dd></div>
      <div><dt className="text-sm text-on-surface-variant">Mã số thuế</dt><dd className="mt-2 break-words font-semibold">{company.taxCode || 'Chưa cập nhật'}</dd></div>
      <div><dt className="text-sm text-on-surface-variant">Ngày tạo</dt><dd className="mt-2 font-semibold">{formatDateTime(company.createdAt)}</dd></div>
      <div><dt className="text-sm text-on-surface-variant">Gói hoạt động</dt><dd className="mt-2"><CompanyBundles bundles={company.bundles} /></dd></div>
      <div><dt className="text-sm text-on-surface-variant">Thành viên</dt><dd className="mt-2 font-semibold">{company.memberCount} thành viên</dd></div>
    </dl>
    <div className="mt-7 flex flex-wrap justify-end gap-3 border-t border-outline-variant pt-5"><CompanyJoinAction company={company} hasCompany={hasCompany} onJoin={onJoin} /></div>
  </dialog>;
}
