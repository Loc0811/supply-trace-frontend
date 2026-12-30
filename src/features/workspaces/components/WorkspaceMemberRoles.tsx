import { useRef, useState } from 'react';
import { useAuthStore } from '@core/auth/auth.store';
import { getSessionVersion } from '@core/api/tokens';
import { useUiStore } from '@core/ui/ui.store';
import { Badge } from '@shared/components/Badge';
import { Button } from '@shared/components/Button';
import { ConfirmModal } from '@shared/components/ConfirmModal';
import { LoadingSpinner } from '@shared/components/LoadingSpinner';
import { useWorkspaceRoles } from '../api/workspaceRoles.api';
import { useWorkspacePeopleMutation } from '../api/useWorkspacePeopleMutation';
import { workspaceError } from '../api/workspace.errors';
import type { WorkspaceMember } from '../types';
import { WorkspacePeopleDialog } from './WorkspacePeopleDialog';
import { WorkspaceQueryError } from './WorkspaceQueryError';

export function WorkspaceMemberRoles({ companyId, workspaceId, member, onClose }: {
  companyId: string; workspaceId: string; member: WorkspaceMember; onClose: () => void;
}) {
  const query = useWorkspaceRoles(companyId, workspaceId);
  const mutation = useWorkspacePeopleMutation(companyId, workspaceId);
  const [selected, setSelected] = useState(member.roles.map((role) => role.id));
  const [confirmClear, setConfirmClear] = useState(false);
  const lock = useRef(false);
  const roles = query.data ?? [];
  const unavailable = member.roles.filter((role) => !roles.some((available) => available.id === role.id));
  const invalid = selected.length > 100 || selected.some((id) => !roles.some((role) => role.id === id && role.status === 'ACTIVE'));
  const save = async () => {
    if (lock.current || invalid || !query.isSuccess || query.isFetching) return;
    lock.current = true;
    const version = getSessionVersion();
    try {
      const result = await mutation.mutateAsync({ type: 'assign', workspaceMembershipId: member.id, roleIds: selected });
      if (!result.current) return;
      useUiStore.getState().toastSuccess('Đã cập nhật vai trò thành viên trong không gian.');
      onClose();
    } catch (error) {
      if (version === getSessionVersion() && useAuthStore.getState().actor?.company?.companyId === companyId) useUiStore.getState().toastError(workspaceError(error, 'Chưa thể gán vai trò trong không gian. Vui lòng thử lại.'));
    } finally { lock.current = false; setConfirmClear(false); }
  };
  return <>
    <WorkspacePeopleDialog title="Gán vai trò không gian" description={`${member.full_name} · Các vai trò hiện tại đã được chọn sẵn. Khi lưu, danh sách đã chọn sẽ thay thế toàn bộ vai trò trong không gian của nhân viên.`} busy={mutation.isPending} onClose={onClose}>
      <form onSubmit={(event) => { event.preventDefault(); if (!selected.length) setConfirmClear(true); else void save(); }}>
        {query.isPending ? <LoadingSpinner label="Đang tải vai trò không gian..." /> : query.isError ? <WorkspaceQueryError error={query.error} onRetry={() => void query.refetch()} /> : <fieldset disabled={mutation.isPending} className="space-y-3">
          <legend className="mb-4 text-sm font-bold">Vai trò · {selected.length} đã chọn</legend>
          {[...roles, ...unavailable].map((role) => {
            const checked = selected.includes(role.id);
            const active = roles.some((available) => available.id === role.id && available.status === 'ACTIVE');
            return <label key={role.id} className="flex min-h-16 cursor-pointer items-center gap-3 rounded-md border border-outline-variant p-4 has-disabled:cursor-default">
              <input type="checkbox" className="size-4 accent-primary" checked={checked} disabled={!checked && (!active || selected.length >= 100)} onChange={(event) => setSelected(event.target.checked ? [...selected, role.id] : selected.filter((id) => id !== role.id))} />
              <span className="min-w-0 flex-1 break-words text-sm font-semibold">{role.name}</span>{!active && <Badge>Không khả dụng</Badge>}
            </label>;
          })}
          {!roles.length && !unavailable.length && <p role="status" className="text-sm text-on-surface-variant">Chưa có vai trò. Tạo vai trò không gian trước khi gán cho nhân viên.</p>}
        </fieldset>}
        {invalid && <p role="status" className="mt-4 text-sm text-on-surface-variant">Bỏ chọn vai trò không khả dụng và chỉ giữ tối đa 100 vai trò trước khi lưu.</p>}
        <p className="mt-5 text-sm text-on-surface-variant">Chỉ gán được vai trò có các quyền nằm trong giới hạn công ty được cấp tại workspace.</p>
        <footer className="mt-6 flex flex-wrap justify-end gap-3 border-t border-outline-variant pt-5">
          <Button variant="secondary" disabled={mutation.isPending} onClick={onClose}>Hủy</Button>
          <Button type="submit" loading={mutation.isPending} disabled={!query.isSuccess || query.isFetching || invalid}>Lưu thay đổi</Button>
        </footer>
      </form>
    </WorkspacePeopleDialog>
    <ConfirmModal isOpen={confirmClear} title="Gỡ toàn bộ vai trò không gian?" description={`${member.full_name} sẽ mất các quyền được cấp qua vai trò trong không gian này.`} confirmLabel="Gỡ toàn bộ vai trò" isPending={mutation.isPending} onConfirm={() => void save()} onClose={() => setConfirmClear(false)} />
  </>;
}
