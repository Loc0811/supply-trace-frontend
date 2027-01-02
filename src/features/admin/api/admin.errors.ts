import { listQueryError } from '@shared/utils/listQuery';
import { parseApiError } from '@core/api/problem';

export function adminError(error: unknown): string {
  const listError = listQueryError(error); if (listError) return listError;
  const problem = parseApiError(error);
  if (problem.status === 403) return 'Bạn không có quyền thực hiện thao tác quản trị này.';
  if (problem.status === 404) return 'Không tìm thấy dữ liệu. Vui lòng tải lại danh sách.';
  if (problem.status === 409) return 'Dữ liệu bị trùng hoặc đã thay đổi. Vui lòng kiểm tra lại.';
  if (problem.status === 429) return `Bạn thao tác quá nhanh. Vui lòng thử lại${problem.retryAfterSeconds ? ` sau ${problem.retryAfterSeconds} giây` : ' sau ít phút'}.`;
  const messages: Record<string, string> = {
    'You cannot suspend your own account.': 'Bạn không thể tự khóa tài khoản đang sử dụng.',
    'Code and fractional behavior of a used unit cannot change.': 'Đơn vị đã được sử dụng nên không thể đổi mã hoặc cách tính số lẻ.',
    'Text must not be blank.': 'Mã và tên đơn vị không được để trống.',
    'Unknown status.': 'Trạng thái lọc không hợp lệ.',
    'Keyword is too long.': 'Từ khóa tối đa 100 ký tự.',
    'from must not be after to.': 'Thời gian bắt đầu phải trước hoặc bằng thời gian kết thúc.',
  };
  if (messages[problem.detail]) return messages[problem.detail];
  if (problem.status === 400 || problem.status === 422) return 'Thông tin chưa hợp lệ hoặc chưa đáp ứng điều kiện xử lý. Vui lòng kiểm tra lại.';
  if (problem.status === 0) return 'Không thể kết nối máy chủ. Vui lòng kiểm tra mạng và thử lại.';
  return 'Chưa thể xử lý yêu cầu quản trị. Vui lòng thử lại.';
}
