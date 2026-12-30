import type { WorkspacePartner, WorkspacePermissionDefinition } from '../types';

export function validateWorkspaceCeiling(partner: WorkspacePartner, ownerCompanyId: string, selected: string[], catalog: WorkspacePermissionDefinition[]) {
  if (partner.status !== 'ACTIVE') return 'Chỉ có thể chỉnh giới hạn quyền cho công ty đang hoạt động.';
  if (!Array.isArray(partner.permissions)) return 'Chưa tải được giới hạn quyền hiện tại. Vui lòng tải lại trước khi chỉnh sửa.';
  if (selected.length > 100) return 'Chỉ được chọn tối đa 100 quyền.';
  if (partner.company_id === ownerCompanyId && !selected.includes('WORKSPACE:settings.manage')) return 'Công ty chủ quản phải giữ quyền quản lý thiết lập không gian.';
  if (selected.some((code) => !catalog.some((permission) => permission.scope === 'WORKSPACE' && permission.code === code))) return 'Có quyền không còn trong danh mục hiện tại. Vui lòng bỏ các quyền không còn khả dụng trước khi lưu.';
  return undefined;
}
