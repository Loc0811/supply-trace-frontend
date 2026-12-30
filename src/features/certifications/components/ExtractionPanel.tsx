import { useEffect, useRef } from 'react';
import { Loader2, Sparkles } from 'lucide-react';
import { parseApiError } from '@core/api/problem';
import { Button } from '@shared/components';
import { useExtractionJob } from '../api/extraction.api';
import type { ExtractionResult } from '../types';

const messages: Record<string, string> = {
  AI_NOT_CONFIGURED: 'Máy chủ chưa cấu hình dịch vụ AI.',
  AI_RATE_LIMITED: 'Đã đạt giới hạn yêu cầu AI. Vui lòng thử lại sau.',
  AI_TIMEOUT: 'Dịch vụ AI phản hồi quá chậm.',
  AI_UNAVAILABLE: 'Dịch vụ AI tạm thời không khả dụng.',
  AI_INVALID_RESULT: 'Kết quả đọc PDF không đúng định dạng.',
  AI_MISSING_FIELD: 'AI không tìm thấy đủ các trường bắt buộc.',
  AI_RETRY_EXHAUSTED: 'AI vẫn chưa đọc được PDF sau nhiều lần thử.',
  AI_INVALID_DATES: 'AI không xác định được ngày hiệu lực hợp lệ.',
  AI_INVALID_FIELD: 'Thông tin trích xuất không hợp lệ.',
  AI_INCOMPLETE_RESPONSE: 'AI trả về kết quả chưa đầy đủ.',
  AI_REQUEST_REJECTED: 'Dịch vụ AI đã từ chối yêu cầu.',
};

interface Props {
  companyId: string;
  jobId: string;
  fileId: string;
  disabled: boolean;
  onRetry: () => void;
  onApply: (result: ExtractionResult, overwrite: boolean) => void;
}

export function ExtractionPanel({ companyId, jobId, fileId, disabled, onRetry, onApply }: Props) {
  const job = useExtractionJob(companyId, jobId);
  const applied = useRef(false);
  const data = job.data;
  const mismatch = data && (data.fileId !== fileId || data.jobId !== jobId);
  const result = !mismatch && data?.status === 'COMPLETED' ? data.result : null;
  useEffect(() => {
    if (result && !applied.current && !disabled) {
      applied.current = true;
      onApply(result, false);
    }
  }, [result, disabled, onApply]);

  const failed = data?.status === 'FAILED' || (data?.status === 'COMPLETED' && !result);
  const status = job.error && parseApiError(job.error).status;
  const pending = !result && !failed && !job.timedOut && !job.error && !mismatch;
  const message = mismatch ? 'Kết quả không thuộc PDF này.'
    : result ? 'Dữ liệu gợi ý từ AI — vui lòng đối chiếu PDF gốc trước khi lưu.'
    : failed ? messages[data.errorCode ?? ''] ?? 'AI không đọc được PDF này. Bạn có thể nhập thủ công.'
    : status === 403 ? 'Bạn không có quyền xem kết quả AI.'
    : status === 404 ? 'Không tìm thấy tác vụ AI.'
    : job.error ? 'Chưa tải được trạng thái AI.'
    : job.timedOut ? 'Đã dừng kiểm tra tự động. Bạn có thể nhập thủ công hoặc kiểm tra lại.'
    : data?.status === 'QUEUED' ? 'Đang xếp hàng chờ AI đọc PDF…' : 'AI đang đọc PDF…';

  return <div className="mb-5 flex flex-wrap items-center gap-3 rounded-md bg-surface-container p-4 text-sm">
    {pending ? <Loader2 size={18} className="animate-spin text-link" aria-hidden="true" />
      : <Sparkles size={18} className="text-link" aria-hidden="true" />}
    <p className="min-w-36 flex-1" role="status">{message}</p>
    {result ? <Button variant="secondary" disabled={disabled} onClick={() => onApply(result, true)}>Áp dụng lại gợi ý AI</Button>
      : failed || mismatch || status === 404 ? <Button variant="secondary" disabled={disabled} onClick={onRetry}>Thử đọc lại</Button>
      : !pending && status !== 403 && <Button variant="secondary" disabled={disabled} loading={job.isFetching}
        onClick={() => void job.refetch()}>Kiểm tra lại</Button>}
  </div>;
}
