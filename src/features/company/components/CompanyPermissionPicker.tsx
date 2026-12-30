import { useId, useState } from 'react';
import { useAuthStore } from '@core/auth/auth.store';
import { Input } from '@shared/components/Input';
import { Badge } from '@shared/components/Badge';
import type { BundleCode } from '@shared/types/common';
import type { PermissionDefinition } from '../types';

const permissionNames: Record<string, string> = {
  'COMPANY:audit.view': 'Xem nhật ký hoạt động',
  'COMPANY:batch.manage': 'Quản lý lô cung cấp',
  'COMPANY:bundle.manage': 'Quản lý gói chức năng',
  'COMPANY:certificate.approve': 'Duyệt chứng nhận',
  'COMPANY:certificate.submit': 'Gửi chứng nhận',
  'COMPANY:cycle.manage': 'Quản lý chu kỳ sản xuất',
  'COMPANY:journal.approve': 'Duyệt nhật ký sản xuất',
  'COMPANY:journal.submit': 'Gửi nhật ký sản xuất',
  'COMPANY:member.manage': 'Quản lý nhân viên',
  'COMPANY:pickup_trip.manage': 'Quản lý chuyến nhận hàng',
  'COMPANY:profile.manage': 'Quản lý hồ sơ công ty',
  'COMPANY:role.manage': 'Quản lý vai trò',
  'COMPANY:supplier_product.manage': 'Quản lý sản phẩm cung cấp',
  'COMPANY:supply_trip.manage': 'Quản lý chuyến cung cấp',
  'COMPANY:transport.bid': 'Gửi báo giá vận tải',
  'COMPANY:transport.dispatch': 'Phân xe và tài xế',
  'COMPANY:transport.drive': 'Thực hiện chuyến vận tải',
  'COMPANY:vehicle.manage': 'Quản lý phương tiện',
  'COMPANY:workspace.create': 'Tạo không gian làm việc',
  'COMPANY:workspace.join': 'Gia nhập và quản lý nhân sự không gian',
};

const bundleNames: Record<BundleCode, string> = {
  SUPPLY: 'Cung cấp',
  TRANSPORT: 'Vận tải',
  DISTRIBUTION: 'Phân phối',
};

function permissionGroup(code: string) {
  if (/:(transport|vehicle|pickup_trip|supply_trip)\./.test(code)) return 'Vận tải';
  if (/:(batch|certificate|cycle|journal|supplier_product)\./.test(code)) return 'Cung cấp và chất lượng';
  return 'Quản trị công ty';
}

export function CompanyPermissionPicker({ permissions, selected, disabled, onChange }: {
  permissions: PermissionDefinition[];
  selected: string[];
  disabled: boolean;
  onChange: (codes: string[]) => void;
}) {
  const [search, setSearch] = useState('');
  const descriptionId = useId();
  const activeBundles = useAuthStore((state) => state.actor?.bundles) ?? [];
  // Legacy catalogs omit bundle metadata even for permissions that require a bundle.
  const missingBundleMetadata = permissions.length > 0 && permissions.every((permission) => permission.bundle_code === undefined);
  const catalog = [...permissions, ...selected.filter((code) => !permissions.some((permission) => permission.code === code))
    .map((code): PermissionDefinition => ({ code, scope: 'COMPANY', description: `Quyền không còn trong danh mục hiện tại (${code})` }))];
  const visible = catalog.filter((permission) => `${permissionNames[permission.code] ?? ''} ${permission.code} ${permission.description}`.toLocaleLowerCase('vi').includes(search.trim().toLocaleLowerCase('vi')));
  const groups = [...new Set(visible.map((permission) => permissionGroup(permission.code)))];
  return <div>
    <Input label="Tìm quyền" type="search" placeholder="Tìm quyền theo tên" value={search} onChange={(event) => setSearch(event.target.value)} />
    {missingBundleMetadata && <p role="status" className="mt-4 text-sm leading-6 text-on-surface-variant">Chưa nhận được thông tin gói của danh mục quyền. Tạm khóa cấp thêm quyền; bạn vẫn có thể bỏ các quyền hiện có. Vui lòng tải lại trang sau khi danh mục được cập nhật.</p>}
    <div className="mt-6 grid gap-6 sm:grid-cols-2">
      {groups.map((group) => <fieldset key={group} className="min-w-0">
        <legend className="mb-3 text-xs font-bold uppercase tracking-wide text-on-surface-variant">{group}</legend>
        <div className="space-y-1">{visible.filter((permission) => permissionGroup(permission.code) === group).map((permission) => {
          const checked = selected.includes(permission.code);
          const bundleOff = Boolean(permission.bundle_code && !activeBundles.includes(permission.bundle_code));
          const blocked = missingBundleMetadata || bundleOff;
          const reason = missingBundleMetadata ? 'Chưa xác định được gói chức năng của quyền này.'
            : bundleOff ? `Cần bật gói ${bundleNames[permission.bundle_code!]} để cấp quyền này.` : undefined;
          const hintId = `${descriptionId}-${permission.code}`;
          return <label key={permission.code} className="flex min-h-11 cursor-pointer items-start gap-3 rounded-md py-3 text-sm has-disabled:cursor-not-allowed has-disabled:text-on-surface-variant">
            <input type="checkbox" className="mt-0.5 size-4 shrink-0 accent-primary disabled:cursor-not-allowed" checked={checked}
              aria-describedby={reason ? hintId : undefined} disabled={disabled || (!checked && (blocked || selected.length >= 100))}
              onChange={(event) => { if (event.target.checked && blocked) return; onChange(event.target.checked ? [...selected, permission.code] : selected.filter((code) => code !== permission.code)); }} />
            <span className="min-w-0 flex-1 break-words"><span className="flex flex-wrap items-center gap-2"><span>{permissionNames[permission.code] ?? permission.description}</span>{blocked && <Badge variant="warning">{missingBundleMetadata ? 'Thiếu thông tin gói' : 'Gói đang tắt'}</Badge>}</span>
              {reason && <span id={hintId} className="mt-1 block text-xs leading-5 text-on-surface-variant">{reason}{checked ? ' Bạn chỉ có thể bỏ quyền này.' : ''}</span>}
            </span>
          </label>;
        })}</div>
      </fieldset>)}
    </div>
    {!visible.length && <p role="status" className="py-6 text-sm text-on-surface-variant">Không có quyền phù hợp.</p>}
  </div>;
}
