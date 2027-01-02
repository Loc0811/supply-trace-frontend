import { getSessionVersion } from '@core/api/tokens';
import { useAuthStore } from '@core/auth/auth.store';
import { useUiStore } from '@core/ui/ui.store';
import { Button } from '@shared/components/Button';
import { Input } from '@shared/components/Input';
import { LoadingSpinner } from '@shared/components/LoadingSpinner';
import { normalizeSearchText } from '@shared/utils/search';
import { Check } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { useWorkspacePeopleMutation } from '../api/useWorkspacePeopleMutation';
import { workspaceError } from '../api/workspace.errors';
import { useWorkspaceEmployees, useWorkspaceMembers } from '../api/workspaceRoles.api';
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
  const selectionVisible = matches.some(employee => employee.id === selected);
  useEffect(() => { if (selected && !selectionVisible) setSelected(''); }, [selected, selectionVisible]);
  const submit = async () => {
    if (lock.current || !existing.isSuccess || !query.isSuccess || !matches.some((employee) => employee.id === selected)) return;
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
        <p className="text-sm text-on-surface-variant" role="status">{matches.length} nhân viên phù hợp</p>
        {!!matches.length && <ul aria-label="Nhân viên khả dụng" className="max-h-72 divide-y divide-outline-variant overflow-y-auto rounded-md border border-outline-variant">
          {matches.map(employee => <li key={employee.id}><button type="button" aria-pressed={selected === employee.id} onClick={() => setSelected(employee.id)}
            className="flex min-h-18 w-full items-center gap-3 px-4 py-3 text-left hover:bg-surface focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-link aria-pressed:bg-primary-container disabled:opacity-50">
            <span aria-hidden="true" className="grid size-10 shrink-0 place-items-center rounded-full bg-primary-container text-sm font-bold text-link">
              {employee.full_name.trim().split(/\s+/).filter(Boolean).slice(0, 2).map((part) => part[0]).join('').toLocaleUpperCase('vi') || 'U'}
            </span>
            <span className="min-w-0 flex-1"><strong className="block wrap-anywhere">{employee.full_name}</strong><span className="block text-sm wrap-anywhere text-on-surface-variant">{employee.email}</span></span>
            <span className="size-5 shrink-0 text-link">{selected === employee.id && <Check size={20} aria-hidden="true" />}</span>
          </button></li>)}
        </ul>}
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
