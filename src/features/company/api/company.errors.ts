import { parseApiError } from '@core/api/problem';

const businessMessages: Record<string, string> = {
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
