import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { apiClient } from '@core/api/client';
import { getSessionVersion } from '@core/api/tokens';
import { useAuthStore } from '@core/auth/auth.store';
import { parseApiError } from '@core/api/problem';
import { dltTopics, type DltRecord, type DltReplayResult, type DltTopic } from '../types';
import { adminKeys } from './admin.api';
import { adminError } from './admin.errors';

export const dltRecordKey = (record: Pick<DltRecord, 'partition' | 'offset'>) => `${record.partition}:${record.offset}`;
export const canReplayRecord = (record: DltRecord) => Number.isSafeInteger(record.partition) && record.partition >= 0 && Number.isSafeInteger(record.offset) && record.offset >= 0;
export const dltErrorCode = (record: DltRecord) => Object.entries(record.headers ?? {}).find(([name]) => /error[-_.]?code|code[-_.]?error/i.test(name))?.[1]?.join(', ') || '—';
export function dltError(error: unknown, replay = false) {
  const problem = parseApiError(error);
  if (replay && (problem.status === 0 || problem.status >= 500)) return 'Chưa xác nhận được kết quả phát lại. Một phần bản ghi có thể đã được gửi. Hãy kiểm tra nhật ký và xử lý trước khi chọn phát lại lần nữa.';
  if (problem.status === 503) return 'Kho sự kiện lỗi đang không khả dụng. Vui lòng thử tải lại sau.';
  if (problem.status === 422) return 'Topic hoặc danh sách phát lại chưa hợp lệ. Chỉ chọn tối đa 20 bản ghi trong 3 topic cho phép.';
  return adminError(error);
}
export function useDltRecords(topic: DltTopic, limit: number) {
  const actor = useAuthStore((state) => state.actor);
  return useQuery({
    queryKey: [...adminKeys.user(actor?.user.id ?? ''), 'dlt', topic, limit],
    queryFn: async ({ signal }) => {
      if (!Object.hasOwn(dltTopics, topic)) throw new Error('Topic không hợp lệ.');
      const { data } = await apiClient.get<DltRecord[]>(`/admin/dlt/${encodeURIComponent(topic)}`, { params: { limit: Math.min(50, Math.max(1, limit)) }, signal });
      return [...new Map(data.map((record) => [dltRecordKey(record), record])).values()];
    }, enabled: Boolean(actor?.systemRoles.includes('SYSTEM_ADMIN')), retry: false, staleTime: 0,
  });
}
export function useDltReplay() {
  const queryClient = useQueryClient();
  return useMutation({
    retry: false,
    mutationFn: async ({ topic, records }: { topic: DltTopic; records: DltRecord[] }) => {
      if (!Object.hasOwn(dltTopics, topic) || !records.length || records.length > 20 || records.some((record) => record.topic !== topic || !canReplayRecord(record))) throw new Error('Danh sách phát lại không hợp lệ.');
      const session = getSessionVersion(), userId = useAuthStore.getState().actor?.user.id ?? '';
      const { data } = await apiClient.post<DltReplayResult>(`/admin/dlt/${encodeURIComponent(topic)}/replay`, {
        records: [...new Map(records.map((record) => [dltRecordKey(record), { partition: record.partition, offset: record.offset }])).values()],
      }, { timeout: 120_000 });
      if (session !== getSessionVersion()) return null;
      await queryClient.invalidateQueries({ queryKey: adminKeys.user(userId) });
      return session === getSessionVersion() ? data : null;
    },
  });
}
