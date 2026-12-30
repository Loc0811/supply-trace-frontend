import { useEffect, useRef } from 'react';
import { X } from 'lucide-react';
import type { WorkspaceDiscoveryItem } from '../types';
import { WorkspaceRelationAction } from './WorkspaceRelationAction';

export function WorkspaceInfoDialog({ workspace, companyId, onJoin, onClose }: {
  workspace: WorkspaceDiscoveryItem; companyId: string; onJoin: () => void; onClose: () => void;
}) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const dialog = dialogRef.current!;
    const previous = document.activeElement as HTMLElement | null;
    if (!dialog.open) dialog.showModal();
    return () => { if (dialog.open) dialog.close(); if (previous?.isConnected) previous.focus(); };
  }, []);
  return <dialog ref={dialogRef} aria-labelledby="workspace-info-title" onCancel={(event) => { event.preventDefault(); onClose(); }}
    className="relative m-auto max-h-[calc(100dvh-32px)] w-[min(700px,calc(100vw-32px))] max-w-none overflow-y-auto rounded-md border border-outline-strong bg-surface-container-low p-6 text-on-surface backdrop:bg-inverse-surface/40 sm:p-8">
    <button type="button" aria-label="Đóng thông tin không gian" onClick={onClose} className="absolute right-4 top-4 grid size-11 place-items-center rounded-md hover:bg-surface"><X size={20} aria-hidden="true" /></button>
    <h2 id="workspace-info-title" className="break-words pe-12 text-2xl font-bold">{workspace.name}</h2>
    <dl className="mt-6 grid min-w-0 gap-6 sm:grid-cols-2">
      <div><dt className="text-sm text-on-surface-variant">Công ty chủ quản</dt><dd className="mt-2 break-words font-semibold">{workspace.owner_company_name}</dd></div>
      <div><dt className="text-sm text-on-surface-variant">Đối tác</dt><dd className="mt-2 font-semibold">{workspace.partner_count} đối tác</dd></div>
      <div className="sm:col-span-2"><dt className="text-sm text-on-surface-variant">Mô tả</dt><dd className="mt-2 whitespace-pre-wrap break-words text-sm leading-6">{workspace.description || 'Chưa có mô tả.'}</dd></div>
      <div className="sm:col-span-2"><dt className="text-sm text-on-surface-variant">Mã không gian</dt><dd className="mt-2 select-all break-all font-mono text-sm">{workspace.id}</dd></div>
    </dl>
    <div className="mt-7 flex flex-wrap justify-end gap-3 border-t border-outline-variant pt-5"><WorkspaceRelationAction workspace={workspace} companyId={companyId} onJoin={onJoin} /></div>
  </dialog>;
}
