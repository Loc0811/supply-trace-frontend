import { useEffect, useRef, useState } from 'react';
import { X } from 'lucide-react';
import { getSessionVersion } from '@core/api/tokens';
import { parseApiError } from '@core/api/problem';
import { useUiStore } from '@core/ui/ui.store';
import { Button } from '@shared/components/Button';
import { Badge } from '@shared/components/Badge';
import { ConfirmModal } from '@shared/components/ConfirmModal';
import { LoadingSpinner } from '@shared/components/LoadingSpinner';
import { formatDateTime } from '@shared/utils/format';
import { companyError } from '../api/company.errors';
import { useCompanyRoles } from '../api/roles.api';
import { useApproveCompanyRequest } from '../api/useApproveCompanyRequest';
import { useCompanyRoleMutation } from '../api/useCompanyRoleMutation';
import type { CompanyJoinRequest, CompanyMember } from '../types';
import { CompanyQueryError } from './CompanyQueryError';

type MemberRoleAssignmentProps = {
  companyId: string;
  onClose: () => void;
} & ({ member: CompanyMember; isOwner: boolean; request?: never; onReject?: never }
  | { request: CompanyJoinRequest; onReject: () => void; member?: never; isOwner?: never });

export function MemberRoleAssignment({ companyId, member, request, isOwner = false, onClose, onReject }: MemberRoleAssignmentProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const lock = useRef(false);
  const roleQuery = useCompanyRoles(companyId);
  const roles = roleQuery.data ?? [];
  const approval = useApproveCompanyRequest(companyId);
  const mutation = useCompanyRoleMutation(companyId);
  const [draftIds, setDraftIds] = useState<string[]>(() => member?.roles?.map((role) => role.id) ?? []);
  const cannotAssignRoles = Boolean(request && roleQuery.isError && parseApiError(roleQuery.error).status === 403);
  const canSubmit = roleQuery.isSuccess || cannotAssignRoles;
  const roleIds = cannotAssignRoles ? [] : isOwner ? [...new Set([...draftIds, ...roles.filter((role) => role.systemDefault).map((role) => role.id)])] : draftIds;
  const [selectionError, setSelectionError] = useState('');
  const [confirmClear, setConfirmClear] = useState(false);
  const pending = mutation.isPending || approval.isPending;
  const name = request?.full_name ?? member!.full_name;
  const invalidSelection = roleIds.some((id) => !roles.some((role) => role.id === id && role.status === 'ACTIVE'));
  useEffect(() => {
    const dialog = dialogRef.current!;
    const previous = document.activeElement as HTMLElement | null;
    if (!dialog.open) dialog.showModal();
    return () => { if (dialog.open) dialog.close(); if (previous?.isConnected) previous.focus(); };
  }, []);
  const save = async () => {
    if (lock.current || invalidSelection || !canSubmit) return;
    lock.current = true;
    const version = getSessionVersion();
    try {
      const current = request
        ? await approval.mutateAsync({ requestId: request.id, roleIds: cannotAssignRoles ? undefined : roleIds })
        : (await mutation.mutateAsync({ type: 'assign', membershipId: member!.id, roleIds })).current;
      if (!current || version !== getSessionVersion()) return;
      useUiStore.getState().toastSuccess(request ? cannotAssignRoles ? 'Đã chấp nhận nhân viên vào công ty.' : 'Đã chấp nhận và gán vai trò cho nhân viên.' : 'Đã cập nhật vai trò nhân viên.');
      onClose();
    } catch (error) {
      if (!request && version === getSessionVersion()) useUiStore.getState().toastError(companyError(error, 'Chưa thể đổi vai trò. Vui lòng thử lại.'));
    } finally {
      lock.current = false;
      setConfirmClear(false);
    }
  };
  return <>
    <dialog ref={dialogRef} aria-labelledby="member-role-title" aria-describedby="member-role-replacement" onCancel={(event) => { event.preventDefault(); if (!pending) onClose(); }}
      className="m-auto max-h-[calc(100dvh-32px)] w-[min(720px,calc(100vw-32px))] max-w-none overflow-y-auto rounded-md border border-outline-variant bg-surface-container-low p-5 text-on-surface backdrop:bg-inverse-surface/60 sm:p-8">
      <div className="mb-6 flex items-start justify-between gap-3"><div className="min-w-0"><h2 id="member-role-title" className="text-2xl font-bold">{request ? 'Duyệt yêu cầu gia nhập' : 'Đổi vai trò công ty'}</h2><p className="mt-3 break-words font-semibold">{name}</p>{member && <p className="mt-1 break-all text-sm text-on-surface-variant">{member.email}</p>}{request && <p className="mt-2 text-sm text-on-surface-variant">{formatDateTime(request.created_at)}</p>}</div>
        <button type="button" aria-label="Đóng phân vai trò" disabled={pending} onClick={onClose} className="grid size-11 shrink-0 place-items-center rounded-md hover:bg-surface"><X size={20} aria-hidden="true" /></button></div>
      {request && <p className="mb-6 whitespace-pre-wrap break-words rounded-md bg-surface-container-high p-4 text-sm leading-6">{request.message || 'Không có lời nhắn.'}</p>}
      <p id="member-role-replacement" className="mb-5 text-sm leading-6 text-on-surface-variant">{request ? cannotAssignRoles ? 'Bạn có thể chấp nhận nhân viên vào công ty mà không gán vai trò.' : 'Chọn vai trò công ty cho nhân viên trước khi chấp nhận yêu cầu gia nhập.' : 'Các vai trò hiện tại của nhân viên đã được chọn sẵn. Khi lưu, danh sách đã chọn sẽ thay thế toàn bộ vai trò hiện tại.'}</p>
      {isOwner && <p role="status" className="mb-5 text-sm text-on-surface-variant">Chủ sở hữu phải giữ vai trò mặc định.</p>}
      <form onSubmit={(event) => {
        event.preventDefault();
        if (pending || !canSubmit) return;
        if (request && !cannotAssignRoles && !roleIds.length) { setSelectionError('Vui lòng chọn ít nhất một vai trò công ty.'); return; }
        if (!request && !roleIds.length) setConfirmClear(true); else void save();
      }} aria-busy={pending}>
        {roleQuery.isPending ? <LoadingSpinner label="Đang tải vai trò..." /> : roleQuery.isError ? <CompanyQueryError error={roleQuery.error} onRetry={() => void roleQuery.refetch()}
          forbiddenMessage={cannotAssignRoles ? 'Bạn không có quyền gán vai trò. Người có quyền quản lý vai trò có thể bổ sung sau khi nhân viên gia nhập.' : undefined} /> : <fieldset disabled={pending} className="min-w-0 space-y-3" aria-describedby={selectionError ? 'member-role-error' : undefined}>
          <legend className="mb-3 font-bold">Vai trò công ty · {roleIds.length} đã chọn</legend>
          {roles.map((role) => <label key={role.id} className={`flex min-h-16 cursor-pointer items-start gap-3 rounded-md border p-4 has-disabled:cursor-default ${roleIds.includes(role.id) ? 'border-primary bg-primary-container/40' : 'border-outline-variant'}`}>
            <input type="checkbox" className="mt-1 size-4 shrink-0 accent-primary" checked={roleIds.includes(role.id)} disabled={(isOwner && role.systemDefault) || (!roleIds.includes(role.id) && (role.status !== 'ACTIVE' || roleIds.length >= 100))}
              onChange={(event) => { setSelectionError(''); setDraftIds(event.target.checked ? [...roleIds, role.id] : roleIds.filter((id) => id !== role.id)); }} />
            <span className="min-w-0 flex-1 break-words text-sm"><span className="font-semibold">{role.name}</span><span className="mt-2 block text-xs text-on-surface-variant">{role.permissions.length} quyền đã cấu hình{role.systemDefault ? ' · Mặc định hệ thống' : ''}</span></span>
            {role.status !== 'ACTIVE' && <Badge>Ngừng hoạt động</Badge>}
          </label>)}
        </fieldset>}
        {selectionError && !cannotAssignRoles && <p id="member-role-error" role="alert" className="mt-3 text-sm text-error">{selectionError}</p>}
        {invalidSelection && <p role="status" className="mt-4 text-sm text-on-surface-variant">Có vai trò vừa ngừng hoạt động. Bỏ chọn vai trò đó trước khi lưu.</p>}
        <p className="mt-5 text-sm text-on-surface-variant">Quyền trong không gian làm việc được cấp riêng.</p>
        <div className="mt-6 flex flex-wrap justify-end gap-3 border-t border-outline-variant pt-5">
          {request && <Button variant="secondary" className="mr-auto" disabled={pending} onClick={onReject}>Từ chối</Button>}
          <Button variant="secondary" disabled={pending} onClick={onClose}>Hủy</Button>
          <Button type="submit" loading={pending} disabled={!canSubmit || roleQuery.isFetching || invalidSelection || (isOwner && !roleIds.some((id) => roles.some((role) => role.id === id && role.systemDefault)))}>{request ? cannotAssignRoles ? 'Chấp nhận vào công ty' : 'Chấp nhận và gán vai trò' : 'Lưu thay đổi'}</Button>
        </div>
      </form>
    </dialog>
    <ConfirmModal isOpen={confirmClear} title="Gỡ toàn bộ vai trò?" description={`${name} sẽ mất các quyền được cấp qua vai trò công ty. Bạn muốn lưu danh sách vai trò trống?`} confirmLabel="Gỡ toàn bộ vai trò" isPending={pending} onConfirm={() => void save()} onClose={() => setConfirmClear(false)} />
  </>;
}
