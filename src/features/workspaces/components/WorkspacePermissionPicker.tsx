import { useState } from 'react';
import { useAuthStore } from '@core/auth/auth.store';
import { Input } from '@shared/components/Input';
import { Badge } from '@shared/components/Badge';
import { normalizeSearchText } from '@shared/utils/search';
import { workspacePermissionNames, workspacePermissionRestriction } from '../api/workspace.ceiling';
import type { WorkspacePermissionDefinition } from '../types';

export function WorkspacePermissionPicker({ catalog, ceiling, selected, disabled, onChange }: {
  catalog: WorkspacePermissionDefinition[]; ceiling: string[]; selected: string[]; disabled: boolean; onChange: (permissions: string[]) => void;
}) {
  const [search, setSearch] = useState('');
  const activeBundles = useAuthStore((state) => state.actor?.bundles) ?? [];
  const permissions = [...catalog, ...selected.filter((code) => !catalog.some((permission) => permission.code === code)).map((code) => ({ code, scope: 'WORKSPACE' as const, description: '' }))];
  const visible = permissions.filter((permission) => normalizeSearchText(`${workspacePermissionNames[permission.code] ?? ''} ${permission.code} ${permission.description}`).includes(normalizeSearchText(search)));
  const group = (code: string) => /:(delivery|receipt|inventory)\./.test(code) ? 'Giao nhận và kho' : 'Điều hành không gian';
  return <div>
    <Input type="search" label="Tìm quyền" placeholder="Tìm quyền theo tên" value={search} onChange={(event) => setSearch(event.target.value)} />
    <div className="mt-6 grid gap-6 sm:grid-cols-2">
      {['Giao nhận và kho', 'Điều hành không gian'].map((name) => <fieldset key={name} disabled={disabled} className="min-w-0">
        <legend className="mb-3 text-xs font-bold uppercase tracking-wide text-on-surface-variant">{name}</legend>
        {visible.filter((permission) => group(permission.code) === name).map((permission) => {
          const checked = selected.includes(permission.code);
          const reason = workspacePermissionRestriction(catalog.find((item) => item.code === permission.code), ceiling, activeBundles);
          const canAdd = !reason && selected.length < 100;
          return <label key={permission.code} className="flex min-h-16 cursor-pointer items-start gap-3 rounded-md py-3 has-disabled:cursor-default has-disabled:opacity-60">
            <input type="checkbox" className="mt-0.5 size-[18px] shrink-0 accent-primary disabled:cursor-not-allowed" checked={checked} disabled={disabled || (!checked && !canAdd)}
              onChange={(event) => {
                if (disabled || (event.target.checked && !canAdd)) return;
                onChange(event.target.checked ? [...selected, permission.code] : selected.filter((code) => code !== permission.code));
              }} />
            <span className="min-w-0 break-words text-sm"><span className="block">{workspacePermissionNames[permission.code] ?? (permission.description || permission.code)}</span><span className="mt-1 block break-all text-xs text-on-surface-variant">{permission.code}</span>
              {reason === 'ceiling' && <Badge variant="warning">Chưa được cấp</Badge>}
              {reason === 'unavailable' && <Badge variant="warning">Không còn khả dụng</Badge>}
            </span>
          </label>;
        })}
      </fieldset>)}
    </div>
    {!visible.length && <p role="status" className="mt-4 text-sm text-on-surface-variant">Không tìm thấy quyền phù hợp.</p>}
  </div>;
}
