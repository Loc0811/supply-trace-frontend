import type { BundleCode } from '@shared/types/common';
import type { WorkspacePartner, WorkspacePermissionDefinition } from '../types';

export function hasRequiredBundle(permission: WorkspacePermissionDefinition, bundles: BundleCode[]) {
  return !permission.bundle_code || Boolean(bundles?.includes(permission.bundle_code));
}

export function workspacePermissionRestriction(
  permission: WorkspacePermissionDefinition | undefined, ceiling: string[], activeBundles: BundleCode[],
) {
  if (!permission || permission.scope !== 'WORKSPACE') return 'unavailable';
  if (!hasRequiredBundle(permission, activeBundles)) return 'bundle';
  if (!ceiling.includes(permission.code)) return 'ceiling';
}

export const workspacePermissionNames: Record<string, string> = {
  'WORKSPACE:mapping.request': 'Đề xuất liên kết sản phẩm',
  'WORKSPACE:order.respond': 'Phản hồi đơn và gửi báo giá',
  'WORKSPACE:order.manage': 'Quản lý đơn mua hàng',
  'WORKSPACE:delivery.view': 'Xem lộ trình giao hàng',
  'WORKSPACE:receipt.confirm': 'Xác nhận nhận hàng',
  'WORKSPACE:inventory.view': 'Xem số lượng nhập kho',
  'WORKSPACE:trace.publish': 'Công bố truy xuất',
  'WORKSPACE:product.manage': 'Quản lý sản phẩm không gian',
  'WORKSPACE:mapping.approve': 'Duyệt liên kết sản phẩm',
  'WORKSPACE:settings.manage': 'Quản lý thiết lập không gian',
};

export const ownerOnlyWorkspacePermissions = new Set(['WORKSPACE:settings.manage']);

export function validateWorkspaceCeiling(partner: WorkspacePartner, ownerCompanyId: string, selected: string[], catalog: WorkspacePermissionDefinition[]) {
  if (partner.status !== 'ACTIVE') return 'Chỉ có thể chỉnh giới hạn quyền cho công ty đang hoạt động.';
  if (!Array.isArray(partner.permissions)) return 'Chưa tải được giới hạn quyền hiện tại. Vui lòng tải lại trước khi chỉnh sửa.';
  if (selected.length > 100) return 'Chỉ được chọn tối đa 100 quyền.';
  if (partner.company_id === ownerCompanyId && !selected.includes('WORKSPACE:settings.manage')) return 'Công ty chủ quản phải giữ quyền quản lý thiết lập không gian.';
  if (partner.company_id !== ownerCompanyId && selected.some((code) => ownerOnlyWorkspacePermissions.has(code))) return 'Quyền quản lý thiết lập không gian chỉ dành riêng cho công ty chủ quản.';
  if (selected.some((code) => !catalog.some((permission) => permission.scope === 'WORKSPACE' && permission.code === code))) return 'Có quyền không còn trong danh mục hiện tại. Vui lòng bỏ các quyền không còn khả dụng trước khi lưu.';
  if (catalog.some((permission) => selected.includes(permission.code) && !partner.permissions.includes(permission.code)
    && !hasRequiredBundle(permission, partner.bundles))) return 'Danh sách quyền khả dụng đã thay đổi. Vui lòng kiểm tra lại lựa chọn.';
  return undefined;
}
