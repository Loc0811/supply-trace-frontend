import { useEffect, useState } from 'react';
import { useMutation, useQuery } from '@tanstack/react-query';
import { apiClient } from '@core/api/client';
import { parseApiError } from '@core/api/problem';
import { getSessionVersion } from '@core/api/tokens';
import { useAuthStore } from '@core/auth/auth.store';
import { stompManager } from '@core/realtime/stompClient';
import type { NotificationPushMessage } from '@core/realtime/useRealtimeSync';
import type { ExtractionJobView } from '../types';

const jobsPath = (companyId: string) => `/companies/${companyId}/certificates/extract-jobs`;
const storageKey = (companyId: string) => `certificate-extraction:${companyId}:${useAuthStore.getState().actor?.user.id}`;
const milliseconds = (value: string | undefined, fallback: number) => {
  const ms = Number(value);
  return Number.isSafeInteger(ms) && ms > 0 && ms <= 2_147_483_647 ? ms : fallback;
};
const interval = milliseconds(import.meta.env.VITE_AI_POLL_INTERVAL_MS, 2500);
const timeout = milliseconds(import.meta.env.VITE_AI_POLL_TIMEOUT_MS, 60000);

interface SavedJob {
  jobId: string;
  fileId: string;
  certificateId?: string;
}

export function savedExtraction(companyId: string): SavedJob | undefined {
  try {
    const entry = JSON.parse(sessionStorage.getItem(storageKey(companyId)) ?? 'null');
    if (typeof entry?.jobId === 'string' && entry.jobId && typeof entry.fileId === 'string' && entry.fileId) return entry;
  } catch { /* Storage may be unavailable in private browsing. */ }
}

export function forgetExtraction(companyId: string, jobId?: string) {
  if (!jobId || savedExtraction(companyId)?.jobId !== jobId) return;
  try { sessionStorage.removeItem(storageKey(companyId)); } catch { /* Optional recovery only. */ }
}

export function useStartExtraction(companyId: string) {
  return useMutation({
    onMutate: () => getSessionVersion(),
    mutationFn: async ({ fileId }: Omit<SavedJob, 'jobId'>) =>
      (await apiClient.post<ExtractionJobView>(jobsPath(companyId), { fileId })).data,
    onSuccess: ({ jobId }, input, session) => {
      if (session !== getSessionVersion()) return;
      try { sessionStorage.setItem(storageKey(companyId), JSON.stringify({ ...input, jobId })); }
      catch { /* Continue tracking in memory. */ }
    },
  });
}

export function useExtractionJob(companyId: string, jobId: string) {
  const [timedOut, setTimedOut] = useState(false);
  const query = useQuery({
    queryKey: ['company', companyId, 'certificate-extraction', jobId],
    queryFn: async ({ signal }) =>
      (await apiClient.get<ExtractionJobView>(`${jobsPath(companyId)}/${encodeURIComponent(jobId)}`, { signal })).data,
    retry: false,
    staleTime: 0,
    refetchInterval: ({ state }) => {
      const status = state.data?.status;
      if (timedOut || (state.error && [403, 404].includes(parseApiError(state.error).status))) return false;
      return status === 'QUEUED' || status === 'PROCESSING' ? interval : false;
    },
  });
  const { data, refetch } = query;
  const finished = data?.status === 'COMPLETED' || data?.status === 'FAILED';
  useEffect(() => {
    if (finished) return;
    const timer = window.setTimeout(() => setTimedOut(true), timeout);
    const refresh = () => { void refetch(); };
    const off = stompManager.subscribe<NotificationPushMessage>('/user/queue/notifications', (event) => {
      const n = event?.notification;
      if (n?.targetType === 'EXTRACTION_JOB' && n.targetId === jobId &&
        (n.type === 'AI_EXTRACTION_COMPLETED' || n.type === 'AI_EXTRACTION_FAILED')) refresh();
    });
    const offReconnect = stompManager.onReconnect(refresh);
    return () => {
      clearTimeout(timer);
      off();
      offReconnect();
    };
  }, [jobId, finished, refetch]);

  return { ...query, timedOut: timedOut && !finished };
}
