import { parseApiError } from '@core/api/problem';

export function workspaceError(error: unknown, fallback = 'Chưa thể tải thông tin không gian. Vui lòng thử lại.') {
  const { status, detail, retryAfterSeconds } = parseApiError(error);
  if (status === 409 && detail === 'A pending join request already exists for this workspace.') return 'Công ty đã có yêu cầu tham gia không gian này đang chờ duyệt.';
  if (status === 409 && detail === 'Request is no longer pending.') return 'Yêu cầu này đã được xử lý. Vui lòng tải lại danh sách.';
  if (status === 409 && detail === 'Only suspended participants can be reactivated; former partners must rejoin.') return 'Chỉ có thể kích hoạt lại đối tác đang tạm đình chỉ. Công ty đã rời cần gửi yêu cầu tham gia mới.';
  if (status === 422 && detail === 'Cannot suspend or remove the owner company.') return 'Không thể đình chỉ hoặc gỡ công ty chủ quản khỏi không gian.';
  if (status === 422 && detail === 'Company must be active in this workspace.') return 'Chỉ có thể chỉnh giới hạn quyền cho công ty đang hoạt động trong không gian.';
  if (status === 422 && detail === 'Owner company must retain workspace settings permission.') return 'Công ty chủ quản phải giữ quyền quản lý thiết lập không gian.';
  if (status === 422 && detail === 'Unknown or inactive permission in this scope.') return 'Có quyền không còn khả dụng trong không gian. Vui lòng tải lại danh mục quyền.';
  if (status === 403) return 'Bạn không có quyền thực hiện thao tác này hoặc gói chức năng cần thiết đang tắt.';
  if (status === 404) return 'Không tìm thấy không gian làm việc. Vui lòng kiểm tra lại mã không gian.';
  if (status === 409) return 'Thông tin đã thay đổi, yêu cầu đã được gửi hoặc công ty đã tham gia không gian. Vui lòng kiểm tra lại.';
  if (status === 422) return 'Không thể thực hiện thao tác với trạng thái hiện tại của công ty hoặc không gian.';
  if (status === 429) return `Bạn gửi yêu cầu quá nhanh. Vui lòng thử lại${retryAfterSeconds ? ` sau ${retryAfterSeconds} giây` : ' sau ít phút'}.`;
  return fallback;
}

