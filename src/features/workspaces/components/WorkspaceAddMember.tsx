import { useWorkspaceMembers } from '../api/workspaceRoles.api';
import { useRef, useState } from 'react';
import { useAuthStore } from '@core/auth/auth.store';
import { getSessionVersion } from '@core/api/tokens';
import { useUiStore } from '@core/ui/ui.store';
import { Button } from '@shared/components/Button';
import { Input } from '@shared/components/Input';
import { Select } from '@shared/components/Select';
import { LoadingSpinner } from '@shared/components/LoadingSpinner';
import { normalizeSearchText } from '@shared/utils/search';
import { useWorkspaceEmployees } from '../api/workspaceRoles.api';
import { useWorkspacePeopleMutation } from '../api/useWorkspacePeopleMutation';
import { workspaceError } from '../api/workspace.errors';
import { WorkspacePeopleDialog } from './WorkspacePeopleDialog';
import { WorkspaceQueryError } from './WorkspaceQueryError';

export function WorkspaceAddMember({ companyId, workspaceId, onClose }: {
  companyId: string; workspaceId: string; onClose: () => void;
}) {
  const query = useWorkspaceEmployees(companyId);
  const existing = useWorkspaceMembers(companyId, workspaceId);
  const mutation = useWorkspacePeopleMutation(companyId, workspaceId);
  const lock = useRef(false);
  const [search, setSearch] = useState('');
  const [selected, setSelected] = useState('');
  const eligible = (query.data ?? []).filter((employee) => employee.status === 'ACTIVE'
    && !(existing.data ?? []).some((member) => member.company_membership_id === employee.id && member.status === 'ACTIVE'));
  const matches = eligible.filter((employee) => normalizeSearchText(`${employee.full_name} ${employee.email}`).includes(normalizeSearchText(search)));
  const options = eligible.filter((employee) => employee.id === selected || matches.some((match) => match.id === employee.id));
  const submit = async () => {
    if (lock.current || !existing.isSuccess || !query.isSuccess || !eligible.some((employee) => employee.id === selected)) return;
    lock.current = true;
    const version = getSessionVersion();
    try {
      const result = await mutation.mutateAsync({ type: 'add', companyMembershipId: selected });
      if (!result.current) return;
      useUiStore.getState().toastSuccess('Đã thêm nhân viên vào không gian. Bạn có thể gán vai trò trong bảng thành viên.');
      onClose();
    } catch (error) {
      if (version === getSessionVersion() && useAuthStore.getState().actor?.company?.companyId === companyId) useUiStore.getState().toastError(workspaceError(error, 'Chưa thể thêm nhân viên. Vui lòng thử lại.'));
    } finally { lock.current = false; }
  };
  return <WorkspacePeopleDialog title="Thêm thành viên" description="Chọn nhân viên đang hoạt động của công ty để cử vào không gian làm việc." busy={mutation.isPending} onClose={onClose}>
    <form onSubmit={(event) => { event.preventDefault(); void submit(); }}>
      {query.isPending || existing.isPending ? <LoadingSpinner label="Đang tải nhân viên công ty..." /> : query.isError || existing.isError ? <WorkspaceQueryError error={query.error ?? existing.error} onRetry={() => { void query.refetch(); void existing.refetch(); }} /> : <fieldset disabled={mutation.isPending} className="space-y-5">
        <Input type="search" label="Tìm nhân viên" placeholder="Tìm theo tên hoặc email" value={search} onChange={(event) => setSearch(event.target.value)} />
        <Select label="Nhân viên" required value={selected} onChange={(event) => setSelected(event.target.value)} options={options.map((employee) => ({ value: employee.id, label: `${employee.full_name} · ${employee.email}` }))} />
        {!eligible.length && <p role="status" className="text-sm text-on-surface-variant">Không còn nhân viên đang hoạt động để thêm vào không gian.</p>}
        {eligible.length > 0 && !matches.length && <p role="status" className="text-sm text-on-surface-variant">Không tìm thấy nhân viên phù hợp.</p>}
      </fieldset>}
      <footer className="mt-6 flex flex-wrap justify-end gap-3 border-t border-outline-variant pt-5">
        <Button variant="secondary" disabled={mutation.isPending} onClick={onClose}>Hủy</Button>
        <Button type="submit" loading={mutation.isPending} disabled={!existing.isSuccess || existing.isFetching || !query.isSuccess || query.isFetching || !eligible.some((employee) => employee.id === selected)}>Thêm thành viên</Button>
      </footer>
    </form>
  </WorkspacePeopleDialog>;
}
