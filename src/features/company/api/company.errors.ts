import { parseApiError } from '@core/api/problem';

const businessMessages: Record<string, string> = {
  'Search query is too long.': 'Từ khóa tìm kiếm tối đa 254 ký tự.',
  'Leave the current company before requesting to join another.': 'Bạn đã thuộc một công ty. Hãy kiểm tra lại trạng thái tài khoản.',
  'Choose another employee.': 'Vui lòng chọn một nhân viên khác để nhận quyền sở hữu.',
  'An ownership transfer is already pending.': 'Đã có yêu cầu chuyển quyền đang chờ xử lý. Hãy hủy hoặc chờ yêu cầu đó kết thúc.',
  'Recipient must be an active employee in this company.': 'Người nhận phải là nhân viên đang hoạt động trong công ty. Vui lòng chọn lại.',
  'Ownership transfer is no longer pending.': 'Yêu cầu chuyển quyền này đã được xử lý. Danh sách sẽ được cập nhật lại.',
  'Ownership transfer has expired.': 'Yêu cầu chuyển quyền đã hết hạn. Chủ sở hữu cần gửi yêu cầu mới.',
  'Company ownership has changed.': 'Chủ sở hữu công ty đã thay đổi. Vui lòng kiểm tra lại thông tin.',
  'Company must be active.': 'Chỉ có thể chuyển quyền khi công ty đang hoạt động.',
  'Role name must not be blank.': 'Tên vai trò không được để trống.',
  'Default Company Owner role cannot be edited.': 'Vai trò Chủ sở hữu mặc định không thể chỉnh sửa.',
  'Company owner must retain the default owner role.': 'Chủ sở hữu công ty phải giữ vai trò Chủ sở hữu mặc định.',
  'Cannot assign an inactive role.': 'Không thể gán vai trò đã ngừng hoạt động. Vui lòng chọn lại.',
  'Unknown, inactive or out-of-scope permission.': 'Có quyền không còn hoạt động hoặc không thuộc phạm vi công ty. Vui lòng tải lại danh mục.',
  'Active company member was not found.': 'Nhân viên không còn hoạt động trong công ty. Vui lòng tải lại danh sách.',
  'Transfer ownership before leaving the company.': 'Bạn là chủ sở hữu. Cần chuyển quyền sở hữu trước khi rời công ty.',
  'This bundle still has active business operations.': 'Không thể tắt gói vì vẫn còn nghiệp vụ đang hoạt động. Hãy hoàn tất các nghiệp vụ liên quan trước.',
  'Company owner cannot be suspended.': 'Không thể đình chỉ chủ sở hữu công ty.',
  'Former employees must submit a new join request.': 'Nhân viên đã rời công ty cần gửi yêu cầu gia nhập mới.',
  'Join request is no longer pending.': 'Yêu cầu này đã được xử lý. Vui lòng tải lại danh sách.',
  'Applicant already belongs to a company.': 'Người gửi yêu cầu đã thuộc một công ty khác.',
  'Company is not active.': 'Công ty hiện không hoạt động.',
  'Company name must not be blank.': 'Tên công ty không được để trống.',
};

export function companyError(error: unknown, fallback = 'Chưa thể tải dữ liệu công ty. Vui lòng thử lại.'): string {
  const problem = parseApiError(error);
  if (problem.status === 403) return 'Bạn không có quyền thực hiện thao tác này trong công ty.';
  if (problem.status === 404) return 'Dữ liệu không còn tồn tại hoặc bạn không còn quyền truy cập. Vui lòng tải lại.';
  if (problem.status === 429) return `Bạn thao tác quá nhanh. Vui lòng thử lại${problem.retryAfterSeconds ? ` sau ${problem.retryAfterSeconds} giây` : ' sau ít phút'}.`;
  if (businessMessages[problem.detail]) return businessMessages[problem.detail];
  if (problem.status === 400) return 'Thông tin chưa hợp lệ. Vui lòng kiểm tra lại các trường đã nhập.';
  if (problem.status === 409) return 'Dữ liệu đã thay đổi hoặc bị trùng. Vui lòng tải lại trước khi thao tác tiếp.';
  if (problem.status === 422) return problem.detail || 'Thao tác chưa đáp ứng điều kiện xử lý của công ty.';
  return fallback;
}
