import { useRef, useState } from 'react';
import { Info } from 'lucide-react';
import { getSessionVersion } from '@core/api/tokens';
import { useAuthStore } from '@core/auth/auth.store';
import { useUiStore } from '@core/ui/ui.store';
import { Button } from '@shared/components/Button';
import { LoadingSpinner } from '@shared/components/LoadingSpinner';
import { useWorkspacePartners, useWorkspacePermissionCatalog } from '../api/workspace.queries';
import { useWorkspaceCeilingMutation } from '../api/useWorkspaceCeilingMutation';
import { hasRequiredBundle, ownerOnlyWorkspacePermissions, validateWorkspaceCeiling, workspacePermissionNames as permissionNames } from '../api/workspace.ceiling';
import { workspaceError } from '../api/workspace.errors';
import type { Workspace } from '../types';
import { WorkspaceQueryError } from './WorkspaceQueryError';

export function PermissionCeilingEditor({ workspace, companyId }: { workspace: Workspace; companyId: string }) {
  const partnersQuery = useWorkspacePartners(companyId, workspace.id);
  const catalogQuery = useWorkspacePermissionCatalog();
  const mutation = useWorkspaceCeilingMutation(companyId, workspace.id);
  const [draft, setDraft] = useState<Record<string, string[]>>({});
  const [validation, setValidation] = useState('');
  const [saving, setSaving] = useState(false);
  const lock = useRef(false);
  const partners = (partnersQuery.data ?? []).filter((partner) => partner.company_id !== workspace.ownerCompanyId && partner.status !== 'LEFT');
  const catalog = catalogQuery.data ?? [];
  const byCode = new Map(catalog.map((permission) => [permission.code, permission]));
  const existingPartnerCodes = new Set(partners.flatMap((partner) => Array.isArray(partner.permissions) ? partner.permissions : []));
  const codes = [...new Set([...catalog.map((permission) => permission.code), ...existingPartnerCodes])]
    .filter((code) => !ownerOnlyWorkspacePermissions.has(code) || existingPartnerCodes.has(code));
  const order = Object.keys(permissionNames);
  codes.sort((a, b) => (order.includes(a) ? order.indexOf(a) : order.length) - (order.includes(b) ? order.indexOf(b) : order.length) || a.localeCompare(b));
  const changes = partners.filter((partner) => partner.status === 'ACTIVE' && Array.isArray(partner.permissions) && draft[partner.id]
    && (draft[partner.id].length !== partner.permissions.length || draft[partner.id].some((code) => !partner.permissions.includes(code))));
  const loading = partnersQuery.isPending || catalogQuery.isPending;
  const error = partnersQuery.error ?? catalogQuery.error;
  const blocked = saving || loading || partnersQuery.isError || catalogQuery.isError || partnersQuery.isFetching || catalogQuery.isFetching;
  const save = async () => {
    if (lock.current || blocked || !changes.length) return;
    for (const partner of changes) {
      const message = validateWorkspaceCeiling(partner, workspace.ownerCompanyId, draft[partner.id], catalog);
      if (message) { setValidation(`${partner.name}: ${message}`); return; }
    }
    setValidation('');
    lock.current = true;
    setSaving(true);
    const version = getSessionVersion();
    let saved = 0;
    try {
      for (const partner of changes) {
        if (!await mutation.mutateAsync({ workspaceCompanyId: partner.id, permissions: draft[partner.id] })) return;
        if (version !== getSessionVersion() || useAuthStore.getState().actor?.company?.companyId !== companyId) return;
        saved += 1;
        setDraft((current) => { const next = { ...current }; delete next[partner.id]; return next; });
      }
      useUiStore.getState().toastSuccess(`Đã lưu giới hạn quyền cho ${saved} công ty.`);
    } catch (cause) {
      if (version === getSessionVersion() && useAuthStore.getState().actor?.company?.companyId === companyId) {
        const message = workspaceError(cause, 'Chưa thể lưu giới hạn quyền. Vui lòng thử lại.');
        useUiStore.getState().toastError(saved ? `Đã lưu ${saved} công ty. ${message} Các thay đổi còn lại chưa được lưu.` : message);
      }
    } finally { lock.current = false; setSaving(false); }
  };
  return <div>
    <header className="mb-6 flex flex-wrap items-center justify-between gap-4">
      <div><h1 className="text-3xl font-bold">Giới hạn quyền đối tác</h1><p className="mt-3 text-[15px] text-on-surface-variant">{workspace.name} / Thiết lập quyền tối đa từng công ty có thể cấp cho nhân viên.</p></div>
      <Button type="submit" form="workspace-ceiling-form" className="min-h-11 sm:min-w-48" loading={saving} disabled={blocked || !changes.length}>Lưu giới hạn</Button>
    </header>
    <form id="workspace-ceiling-form" onSubmit={(event) => { event.preventDefault(); void save(); }} noValidate aria-busy={saving}
      className="rounded-md border border-outline-variant bg-surface-container-low p-4 sm:p-6">
      <h2 className="mb-5 text-lg font-bold">Ma trận quyền theo công ty</h2>
      <p className="mb-6 flex items-start gap-3 rounded-md bg-primary-container p-4 text-sm leading-5 text-link"><Info size={18} aria-hidden="true" className="mt-0.5 shrink-0" /><span>Chỉ chủ không gian được thay đổi giới hạn. Nhân viên cần được gán vai trò riêng. Quyền thực tế còn phụ thuộc gói chức năng của từng công ty.</span></p>
      {validation && <p role="alert" className="mb-5 text-sm text-error">{validation}</p>}
      {loading ? <LoadingSpinner label="Đang tải ma trận quyền..." /> : error ? <WorkspaceQueryError error={error} onRetry={() => { void partnersQuery.refetch(); void catalogQuery.refetch(); }} />
        : partners.length ? <>
          {partners.some((partner) => !Array.isArray(partner.permissions)) && <p role="status" className="mb-4 text-sm text-on-surface-variant">Chưa nhận được giới hạn quyền hiện tại của một số công ty. Vui lòng tải lại dữ liệu trước khi chỉnh sửa.</p>}
          <div role="region" aria-label="Ma trận giới hạn quyền đối tác" tabIndex={0} className="overflow-x-auto">
            <table className="w-full border-collapse text-left text-sm"><caption className="sr-only">Giới hạn quyền của công ty đối tác trong {workspace.name}</caption>
              <thead className="border-b border-outline-variant"><tr><th scope="col" className="min-w-64 px-4 py-4 font-bold">Quyền trong không gian</th>
                {partners.map((partner) => <th key={partner.id} scope="col" className="min-w-48 max-w-72 px-4 py-4 font-bold"><span className="block break-words">{partner.name}</span><span className="mt-1 block text-xs font-normal text-on-surface-variant">{partner.status === 'SUSPENDED' ? 'Tạm đình chỉ' : 'Đang hoạt động'}</span></th>)}
              </tr></thead>
              <tbody className="divide-y divide-outline-variant">{codes.map((code) => <tr key={code}>
                <th scope="row" className="px-4 py-4 font-medium"><span className="block">{permissionNames[code] ?? byCode.get(code)?.description ?? code}</span>{ownerOnlyWorkspacePermissions.has(code) ? <span className="mt-1 block text-xs text-on-surface-variant">Chỉ dành cho công ty chủ quản · Chỉ cho phép bỏ quyền</span> : !byCode.has(code) && <span className="mt-1 block text-xs text-on-surface-variant">Không còn trong danh mục · Chỉ cho phép bỏ quyền</span>}</th>
                {partners.map((partner) => {
                  const loaded = Array.isArray(partner.permissions);
                  const selected = draft[partner.id] ?? (loaded ? partner.permissions : []);
                  const checked = selected.includes(code);
                  const permission = byCode.get(code);
                  const ownerOnly = ownerOnlyWorkspacePermissions.has(code);
                  const canGrant = !ownerOnly && Boolean(permission && hasRequiredBundle(permission, partner.bundles));
                  return <td key={partner.id} className="px-4 py-2">
                    {partner.status !== 'ACTIVE' ? <span className="text-on-surface-variant">Tạm khóa</span> : !loaded ? <span className="text-on-surface-variant">Chưa có dữ liệu</span>
                      : <label className="flex min-h-11 cursor-pointer items-center gap-2.5 has-disabled:cursor-not-allowed has-disabled:text-on-surface-variant">
                        <input type="checkbox" checked={checked} disabled={blocked || (!checked && (!canGrant || selected.length >= 100))}
                          aria-label={`${permissionNames[code] ?? code} — ${partner.name}`} className="size-4 shrink-0 accent-primary disabled:cursor-not-allowed"
                          onChange={(event) => {
                            const grant = event.target.checked;
                            setValidation('');
                            setDraft((current) => {
                              const previous = current[partner.id] ?? partner.permissions;
                              if (grant && (!canGrant || previous.length >= 100)) return current;
                              return { ...current, [partner.id]: grant ? [...new Set([...previous, code])] : previous.filter((value) => value !== code) };
                            });
                          }} />{checked ? 'Cho phép' : 'Không cấp'}
                      </label>}
                  </td>;
                })}
              </tr>)}</tbody>
            </table>
          </div>
          {!codes.length && <p role="status" className="py-6 text-sm text-on-surface-variant">Chưa có quyền không gian trong danh mục.</p>}
          <p role="status" className="mt-5 text-xs text-on-surface-variant">{changes.length ? `${changes.length} công ty có thay đổi chưa lưu. Mỗi công ty được lưu riêng.` : 'Các giới hạn đang hiển thị là dữ liệu đã lưu.'}</p>
        </> : <p role="status" className="text-sm text-on-surface-variant">Chưa có đối tác để cấu hình giới hạn quyền.</p>}
    </form>
  </div>;
}
