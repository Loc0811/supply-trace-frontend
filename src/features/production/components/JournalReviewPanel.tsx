import { useState } from 'react';
import { Paperclip } from 'lucide-react';
import { ApiError, parseApiError } from '@core/api/problem';
import { getSessionVersion } from '@core/api/tokens';
import { getCompanyFileDownloadUrl } from '@core/api/upload';
import { useAuthStore } from '@core/auth/auth.store';
import { useUiStore } from '@core/ui/ui.store';
import { Button, FormField } from '@shared/components';
import { controlClassName } from '@shared/components/formStyles';
import { formatDateTime } from '@shared/utils/format';
import { useJournalMutation } from '../api/journals.api';
import { journalStatuses, type JournalTemplate, type JournalView } from '../types';

interface Props {
  companyId: string;
  journal: JournalView;
  active: boolean;
  templates?: Map<string, JournalTemplate>;
  onRevise: () => void;
}

const statusColors = {
  DRAFT: 'bg-surface-container-high text-on-surface-variant',
  SUBMITTED: 'bg-primary-container text-link',
  APPROVED: 'bg-emerald-50 text-emerald-800',
  REJECTED: 'bg-red-50 text-error',
};

function displayValue(value: unknown) {
  if (value == null || value === '') return '—';
  if (typeof value === 'boolean') return value ? 'Có' : 'Không';
  return String(value);
}

function EvidenceLink({ companyId, fileId, index }: { companyId: string; fileId: string; index: number }) {
  const [loading, setLoading] = useState(false);
  async function openFile() {
    const session = getSessionVersion();
    const tab = window.open('about:blank', '_blank');
    if (!tab) {
      useUiStore.getState().toastError('Hãy cho phép mở cửa sổ mới để xem minh chứng.');
      return;
    }
    tab.opener = null;
    setLoading(true);
    try {
      const { downloadUrl } = await getCompanyFileDownloadUrl(companyId, fileId);
      if (session !== getSessionVersion()) return tab.close();
      const url = new URL(downloadUrl);
      if (!['http:', 'https:'].includes(url.protocol)) throw new Error();
      // Storage sets Content-Disposition: attachment. Preview verified formats when CORS allows it.
      const response = await fetch(url, { credentials: 'omit' }).catch(() => null);
      if (response && !response.ok) throw new ApiError({ status: response.status, detail: response.statusText });
      const file = await response?.blob();
      if (session !== getSessionVersion()) return tab.close();
      if (file && ['image/jpeg', 'image/png', 'image/webp', 'application/pdf'].includes(file.type)) {
        const preview = URL.createObjectURL(file);
        window.setTimeout(() => URL.revokeObjectURL(preview), 60_000);
        tab.location.replace(preview);
      } else {
        tab.location.replace(url.href);
      }
    } catch (err) {
      tab.close();
      if (session === getSessionVersion()) useUiStore.getState().toastError(parseApiError(err).status === 403
        ? 'Bạn không có quyền xem tệp minh chứng.' : 'Không thể mở tệp minh chứng. Vui lòng thử lại.');
    } finally {
      setLoading(false);
    }
  }
  return <button type="button" className="inline-flex items-center gap-1 py-1 text-sm font-semibold text-link hover:underline"
    disabled={loading} onClick={() => void openFile()}><Paperclip size={15} aria-hidden="true" />{loading ? 'Đang mở…' : `Minh chứng ${index + 1}`}</button>;
}

export function JournalReviewPanel({ companyId, journal, active, templates, onRevise }: Props) {
  const user = useAuthStore((state) => state.actor?.user);
  const mutation = useJournalMutation(companyId, journal.productionCycleId);
  const [note, setNote] = useState('');
  const [showPublished, setShowPublished] = useState(false);
  const { latestRevision: latest, publishedRevision: published } = journal;
  const revision = showPublished && published ? published : latest;
  const template = templates?.get(revision.activityTypeVersionId);
  const { status } = revision;
  const fields = template?.version.fieldSchema.fields ?? Object.keys(revision.data).map((key) => ({ key, label: key }));
  const busy = mutation.isPending;
  const noteError = mutation.error && parseApiError(mutation.error).fieldErrors.note
    ? 'Vui lòng kiểm tra lại ghi chú.' : undefined;

  function review(action: 'approve' | 'reject' | 'submit') {
    if (!active || busy || showPublished) return;
    mutation.mutate({ action, journalId: journal.id, revisionId: latest.id, note });
  }

  return <section id="journal-detail" className="min-w-0 scroll-mt-4 rounded-md border border-outline-variant bg-white p-4 sm:p-6">
    <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
      <h2 className="min-w-0 text-[19px] font-bold wrap-anywhere">{template?.activity.name ?? 'Hoạt động'} • Bản sửa {String(revision.revisionNumber).padStart(2, '0')}</h2>
      <span className={`rounded-md px-4 py-1.5 text-[13px] font-semibold ${statusColors[status]}`}>{journalStatuses[status]}</span>
    </div>
    {published && published.id !== latest.id ? <div className="mb-4 flex flex-wrap gap-2">
      {[false, true].map((isPublished) => <button key={String(isPublished)} type="button" aria-pressed={showPublished === isPublished}
        disabled={busy} onClick={() => setShowPublished(isPublished)}
        className="rounded-md border border-outline-variant px-3 py-2 text-sm font-semibold aria-pressed:bg-primary-container aria-pressed:text-link">
        {isPublished ? `Đang công bố • Bản ${published.revisionNumber}` : `Mới nhất • Bản ${latest.revisionNumber}`}
      </button>)}
    </div> : <p className="mb-3 text-sm text-on-surface-variant">
      {published ? 'Bản mới nhất đang được công bố.' : 'Bản mới nhất • Chưa công bố'}
    </p>}
    <dl className="divide-y divide-outline-variant [&>div]:py-3 [&_dt]:text-[13px] [&_dt]:text-on-surface-variant [&_dd]:mt-1 [&_dd]:font-semibold [&_dd]:wrap-anywhere">
      <div><dt>Người ghi</dt><dd>{revision.submittedBy === user?.id ? user.fullName : revision.submittedBy}</dd></div>
      <div><dt>Thời điểm</dt><dd>{formatDateTime(revision.occurredAt)}</dd></div>
      {fields.map((field) => <div key={field.key}>
        <dt>{field.label}{'publicTrace' in field && field.publicTrace === true && <span className="ml-2 font-semibold text-link">Công khai QR</span>}</dt>
        <dd className="whitespace-pre-wrap">{displayValue(Object.hasOwn(revision.data, field.key) ? revision.data[field.key] : null)}</dd>
      </div>)}
      {!!revision.fileIds.length && <div><dt>Minh chứng</dt>
        <dd className="flex flex-wrap gap-x-4">{revision.fileIds.map((id, index) =>
          <EvidenceLink key={id} companyId={companyId} fileId={id} index={index} />)}</dd>
      </div>}
      {revision.reviewedAt && <div>
        <dt>{status === 'APPROVED' ? 'Đã phê duyệt' : 'Đã trả lại'} • {formatDateTime(revision.reviewedAt)}</dt>
        {revision.reviewNote && <dd className="whitespace-pre-wrap">{revision.reviewNote}</dd>}
      </div>}
    </dl>
    {revision.amendmentReason && <p className="mt-3 rounded-md bg-primary-container p-4 text-sm whitespace-pre-wrap wrap-anywhere text-link">
      <strong>Lý do đính chính</strong> · {revision.amendmentReason}
    </p>}
    {!active ? <p className="mt-5 text-sm text-on-surface-variant">Chu kỳ đã đóng. Nhật ký chỉ được xem.</p> : !showPublished &&
      <div className="mt-6">
        {status === 'DRAFT' ? <Button className="min-h-11 w-full" loading={busy} onClick={() => review('submit')}>Gửi duyệt</Button>
          : status === 'SUBMITTED' ? <>
            <FormField id="journal-note" label="Ý kiến kiểm tra" error={noteError}>
              <textarea id="journal-note" className={controlClassName} rows={2} maxLength={2000} disabled={busy}
                placeholder="Ghi rõ nội dung cần sửa nếu trả lại bản ghi." value={note}
                onChange={(e) => { setNote(e.target.value); if (noteError) mutation.reset(); }} />
            </FormField>
            <div className="mt-6 grid gap-4 sm:grid-cols-[268fr_338fr]">
              <Button variant="secondary" className="min-h-11 rounded-md! border border-outline-variant bg-white! enabled:hover:bg-surface!"
                disabled={busy} loading={busy && mutation.variables?.action === 'reject'} onClick={() => review('reject')}>Trả lại để sửa</Button>
              <Button className="min-h-11" disabled={busy} loading={busy && mutation.variables?.action === 'approve'}
                onClick={() => review('approve')}>Phê duyệt</Button>
            </div>
          </> : <>
            <Button className="min-h-11 w-full" disabled={template?.activity.status !== 'ACTIVE'} onClick={onRevise}>
              {published ? 'Tạo bản đính chính' : 'Tạo bản sửa'}
            </Button>
            {template?.activity.status !== 'ACTIVE' && <p className="mt-3 text-sm text-on-surface-variant">
              {template ? 'Loại hoạt động đã ngừng sử dụng.' : 'Chưa tải được mẫu gốc để tạo bản sửa.'}
            </p>}
          </>}
      </div>}
  </section>;
}
