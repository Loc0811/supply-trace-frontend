import { parseApiError } from '@core/api/problem';

export interface ListQuery { page?: number; size?: number; q?: string; status?: string | string[] }
export function cleanQuery<T extends Record<string, unknown>>(params: T) {
  return Object.fromEntries(
    Object.entries(params).filter(([, value]) => value !== undefined && value !== '' && (!Array.isArray(value) || value.length > 0)),
  );
}

export const readPage = (value: string | null) => value && /^\d+$/.test(value) && Number.isSafeInteger(Number(value)) ? Number(value) : 0;
export function listQueryError(error: unknown): string | undefined {
  const { status, detail } = parseApiError(error);
  if (status === 400 && /maximum offset|MAX_OFFSET|deep.*offset/i.test(detail)) return 'Trang yêu cầu vượt giới hạn 10.000 bản ghi. Hãy thu hẹp từ khóa hoặc bộ lọc rồi quay lại trang đầu.';
  if (status === 400 && /search query|keyword.*long/i.test(detail)) return 'Từ khóa tìm kiếm tối đa 100 ký tự. Vui lòng rút gọn từ khóa.';
  if (status === 503 && /query|narrow.*filter|search.*timeout/i.test(detail)) return 'Truy vấn quá lâu. Hãy thu hẹp từ khóa hoặc bộ lọc rồi thử lại.';
  return undefined;
}
