import { queryOptions, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { apiClient } from '@core/api/client';
import { parseApiError } from '@core/api/problem';
import { getSessionVersion } from '@core/api/tokens';
import { useUiStore } from '@core/ui/ui.store';
import type { PageResponse } from '@shared/types/common';
import type { ActivityType, ActivityTypeVersion, JournalInput, JournalRevision, JournalTemplate, JournalView } from '../types';

const journalKey = (companyId: string, cycleId: string) =>
  ['company', companyId, 'production-cycles', cycleId, 'journals'] as const;
const journalPath = (companyId: string, cycleId: string) =>
  `/companies/${companyId}/production-cycles/${cycleId}/journals`;
const revisionsKey = (companyId: string, journalId: string) =>
  ['company', companyId, 'journals', journalId, 'revisions'] as const;
const revisionsPath = (companyId: string, journalId: string) =>
  `/companies/${companyId}/journals/${journalId}/revisions`;

export function useJournals(companyId: string, cycleId: string, page: number) {
  return useQuery({
    queryKey: [...journalKey(companyId, cycleId), page],
    retry: false,
    queryFn: async ({ signal }) => {
      const { data } = await apiClient.get<PageResponse<JournalView>>(journalPath(companyId, cycleId), {
        params: { page, size: 5 }, signal,
      });
      return data;
    },
  });
}

export function useJournalRevisions(companyId: string, journalId: string, page: number, enabled: boolean) {
  return useQuery({
    queryKey: [...revisionsKey(companyId, journalId), page],
    enabled,
    retry: false,
    queryFn: async ({ signal }) => {
      const { data } = await apiClient.get<PageResponse<JournalRevision>>(revisionsPath(companyId, journalId), {
        params: { page, size: 1 }, signal,
      });
      return data;
    },
  });
}

export function journalVersions(companyId: string, typeId: string) {
  return queryOptions({
    queryKey: ['company', companyId, 'activity-types', typeId, 'versions', 'journal'],
    enabled: !!typeId,
    staleTime: 60_000,
    retry: false,
    queryFn: async ({ signal }) => {
      const versions = new Map<string, ActivityTypeVersion>();
      for (let page = 0; page < 20; page++) {
        const { data } = await apiClient.get<PageResponse<ActivityTypeVersion>>(
          `/companies/${companyId}/activity-types/${typeId}/versions`,
          { params: { page, size: 100 }, signal },
        );
        data.content.forEach((version) => versions.set(version.id, version));
        if (page + 1 >= data.totalPages) return [...versions.values()];
      }
      throw new Error('Không tải được đầy đủ phiên bản mẫu.');
    },
  });
}

// JournalView only contains version IDs. Reuse the form's cache and stop as soon as
// the exact schemas for the visible revisions (including retired types) are found.
export function useJournalTemplates(companyId: string, types: ActivityType[], revisions: JournalRevision[]) {
  const client = useQueryClient();
  const ids = new Set(revisions.map((revision) => revision.activityTypeVersionId));
  return useQuery({
    queryKey: ['company', companyId, 'journal-templates', [...ids].sort(), types.map((type) => type.id)],
    enabled: !!ids.size && !!types.length,
    retry: false,
    queryFn: async ({ signal }) => {
      const versions = new Map<string, ActivityTypeVersion>();
      const missing = [];
      const loaded = [];
      for (const type of types) {
        const options = journalVersions(companyId, type.id);
        const cached = client.getQueryData(options.queryKey);
        for (const version of cached ?? []) if (ids.has(version.id)) versions.set(version.id, version);
        if (cached) loaded.push(options);
        else missing.push(options);
      }
      // A newly referenced version may have been created in a different session.
      missing.push(...loaded);
      for (let i = 0; i < missing.length && versions.size < ids.size; i += 4) {
        signal.throwIfAborted();
        const lists = await Promise.all(missing.slice(i, i + 4).map((options) => client.fetchQuery({ ...options, staleTime: 0 })));
        for (const version of lists.flat()) if (ids.has(version.id)) versions.set(version.id, version);
      }
      return versions;
    },
    select: (versions) => {
      const templates = new Map<string, JournalTemplate>();
      const byId = new Map(types.map((type) => [type.id, type]));
      for (const [id, version] of versions) {
        const activity = byId.get(version.activityTypeId);
        if (activity) templates.set(id, { activity, version });
      }
      return templates;
    },
  });
}

type JournalChange =
  | { action: 'create'; input: JournalInput }
  | { action: 'revise'; journalId: string; input: JournalInput }
  | { action: 'submit' | 'approve' | 'reject'; journalId: string; revisionId: string; note?: string };

export function useJournalMutation(companyId: string, cycleId: string) {
  const client = useQueryClient();
  const queryKey = journalKey(companyId, cycleId);
  return useMutation({
    onMutate: () => getSessionVersion(),
    mutationFn: async (change: JournalChange) => {
      if (change.action === 'create') {
        return (await apiClient.post<JournalView>(journalPath(companyId, cycleId), change.input)).data;
      }
      const path = revisionsPath(companyId, change.journalId);
      if (change.action === 'revise') return (await apiClient.post<JournalView>(path, change.input)).data;
      const body = change.action === 'submit' ? undefined : { note: change.note?.trim() || undefined };
      return (await apiClient.post<JournalView>(`${path}/${change.revisionId}/${change.action}`, body)).data;
    },
    onSuccess: async (journal, change, session) => {
      if (session !== getSessionVersion()) return;
      await client.cancelQueries({ queryKey });
      if (session !== getSessionVersion()) return;
      client.setQueriesData<PageResponse<JournalView>>({ queryKey }, (old) => old && ({
        ...old, content: old.content.map((item) => item.id === journal.id ? journal : item),
      }));
      void client.invalidateQueries({ queryKey });
      if (change.action !== 'create') {
        void client.invalidateQueries({ queryKey: revisionsKey(companyId, change.journalId) });
      }
      const message = change.action === 'approve' ? 'Đã phê duyệt và công bố nhật ký.'
        : change.action === 'reject' ? 'Đã trả lại nhật ký để sửa.'
        : journal.latestRevision.status === 'DRAFT' ? 'Đã lưu bản nháp.' : 'Đã gửi nhật ký để duyệt.';
      useUiStore.getState().toastSuccess(message);
    },
    onError: (error, change, session) => {
      if (session !== getSessionVersion()) return;
      const { status, detail, errors } = parseApiError(error);
      if (status === 400 && errors.length) return;
      const review = change.action === 'approve' || change.action === 'reject';
      if (status === 409 && detail.includes('newer version')) {
        void client.invalidateQueries({ queryKey: ['company', companyId, 'activity-types'] });
      }
      if (status === 409 || status === 404) {
        void client.invalidateQueries({ queryKey });
        void client.invalidateQueries({ queryKey: ['company', companyId, 'production-cycles'], exact: true });
      }
      useUiStore.getState().toastError(status === 403
        ? review ? 'Bạn không có quyền duyệt nhật ký.' : 'Bạn không có quyền ghi hoặc gửi nhật ký.'
        : status === 409 && detail.includes('read-only') ? 'Chu kỳ đã đóng. Bạn chỉ có thể xem nhật ký.'
        : status === 409 && detail.includes('newer version') ? 'Mẫu hoạt động vừa có phiên bản mới. Biểu mẫu đã được cập nhật theo bản mới nhất.'
        : status === 409 ? 'Trạng thái nhật ký đã thay đổi. Vui lòng kiểm tra lại bản mới nhất.'
        : status === 404 ? 'Không tìm thấy chu kỳ, nhật ký hoặc mẫu hoạt động.'
        : status === 422 && detail.includes('inactive') ? 'Loại hoạt động đã ngừng sử dụng.'
        : status === 422 && detail.includes('File') ? 'Tệp minh chứng chưa được xác minh hoặc không còn khả dụng.'
        : status === 422 ? 'Dữ liệu không phù hợp với mẫu hoạt động. Vui lòng kiểm tra lại.'
        : status === 429 ? 'Bạn thao tác quá nhanh. Vui lòng thử lại sau.'
        : 'Không thể cập nhật nhật ký. Vui lòng thử lại.');
    },
  });
}
