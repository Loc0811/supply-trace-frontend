import { useEffect, useId, useRef, useState } from 'react';
import { History, Paperclip } from 'lucide-react';
import { ApiError, parseApiError } from '@core/api/problem';
import { getSessionVersion } from '@core/api/tokens';
import { getCompanyFileDownloadUrl } from '@core/api/upload';
import { useAuthStore } from '@core/auth/auth.store';
import { useUiStore } from '@core/ui/ui.store';
import { Button, FormField, LoadingSpinner } from '@shared/components';
import { controlClassName } from '@shared/components/formStyles';
import { formatDateTime } from '@shared/utils/format';
import { useJournalMutation, useJournalRevisions, useJournalTemplates } from '../api/journals.api';
import { journalStatuses, type ActivityType, type JournalRevision, type JournalTemplate, type JournalView } from '../types';

interface Props {
  companyId: string;
  journal: JournalView;
  active: boolean;
  activities: ActivityType[];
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

function RevisionStatus({ status }: { status: JournalRevision['status'] }) {
  return <span className={`rounded-md px-4 py-1.5 text-[13px] font-semibold ${statusColors[status]}`}>{journalStatuses[status]}</span>;
}

function RevisionDetails({ companyId, revision, template }: {
  companyId: string;
  revision: JournalRevision;
  template?: JournalTemplate;
}) {
  const user = useAuthStore((state) => state.actor?.user);
  const fields = template?.version.fieldSchema.fields ?? Object.keys(revision.data).map((key) => ({ key, label: key }));

  return <>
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
      {(revision.reviewedAt || revision.reviewNote) && <div>
        <dt>{revision.status === 'APPROVED' ? 'Đã phê duyệt' : 'Đã trả lại'}{revision.reviewedAt && ` • ${formatDateTime(revision.reviewedAt)}`}</dt>
        {revision.reviewNote && <dd className="whitespace-pre-wrap">{revision.reviewNote}</dd>}
      </div>}
    </dl>
    {revision.amendmentReason && <p className="mt-3 rounded-md bg-primary-container p-4 text-sm whitespace-pre-wrap wrap-anywhere text-link">
      <strong>Lý do đính chính</strong> · {revision.amendmentReason}
    </p>}
  </>;
}

function RevisionHistory({ companyId, journalId, activities, onClose }: {
  companyId: string;
  journalId: string;
  activities: ActivityType[];
  onClose: () => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  const [page, setPage] = useState(0);
  const history = useJournalRevisions(companyId, journalId, page, !!journalId);
  const revision = history.data?.content[0];
  const templates = useJournalTemplates(companyId, activities, history.data?.content ?? []);
  const template = revision && templates.data?.get(revision.activityTypeVersionId);
  const error = history.error ?? templates.error;
  const forbidden = !!error && parseApiError(error).status === 403;

  useEffect(() => {
    const element = dialog.current!;
    const previous = document.activeElement;
    if (!element.open) element.showModal();
    return () => {
      if (element.open) element.close();
      if (previous instanceof HTMLElement && previous.isConnected) previous.focus({ preventScroll: true });
    };
  }, []);

  useEffect(() => {
    if (error) useUiStore.getState().toastError(forbidden ? 'Bạn không có quyền xem dữ liệu này.'
      : history.error ? 'Không tải được lịch sử chỉnh sửa.' : 'Không tải được mẫu hoạt động.');
  }, [error, forbidden, history.error]);

  return <dialog ref={dialog} aria-labelledby={titleId} onCancel={(event) => { event.preventDefault(); onClose(); }}
    className="m-auto w-[calc(100%-2rem)] max-w-xl rounded-md border border-outline-variant bg-white text-on-surface backdrop:bg-inverse-surface/60">
    <div className="flex max-h-[90dvh] flex-col">
      <h2 id={titleId} className="border-b border-outline-variant px-5 py-4 text-xl font-bold sm:px-6">Lịch sử chỉnh sửa</h2>
      <div key={page} className="min-h-0 overflow-y-auto p-5 sm:p-6" aria-live="polite">
        {error && <div className="flex flex-wrap items-center justify-between gap-2 text-sm text-on-surface-variant">
          {forbidden ? 'Bạn không có quyền xem mục này.' : <>
            {history.error ? 'Chưa tải được bản sửa.' : 'Chưa tải được nhãn trường.'}
            <Button variant="secondary" onClick={() => void (history.error ? history.refetch() : templates.refetch())}>Thử lại</Button>
          </>}
        </div>}
        {history.isFetching || templates.isLoading ? <LoadingSpinner label="Đang tải bản sửa..." /> : !history.error && (revision ? <>
          <div className="mb-3 flex flex-wrap items-center gap-2">
            <h3 className="mr-auto text-lg font-bold">Bản sửa {String(revision.revisionNumber).padStart(2, '0')}</h3>
            <RevisionStatus status={revision.status} />
            {revision.published && <span className="rounded-md bg-primary-container px-3 py-1.5 text-[13px] font-semibold text-link">Đang công bố</span>}
          </div>
          {template && <p className="mb-2 text-sm wrap-anywhere text-on-surface-variant">
            {template.activity.name} • Phiên bản mẫu {template.version.versionNumber}
          </p>}
          <RevisionDetails companyId={companyId} revision={revision} template={template} />
        </> : <p className="text-sm text-on-surface-variant">Chưa có bản sửa.</p>)}
      </div>
      <footer className="flex flex-wrap gap-2 border-t border-outline-variant px-5 py-4 sm:px-6">
        <Button variant="secondary" disabled={!page || history.isFetching} onClick={() => setPage(page - 1)}>Mới hơn</Button>
        <Button variant="secondary" disabled={history.isFetching || page + 1 >= (history.data?.totalPages ?? 0)}
          onClick={() => setPage(page + 1)}>Cũ hơn</Button>
        <Button className="ml-auto" onClick={onClose}>Đóng</Button>
      </footer>
    </div>
  </dialog>;
}

export function JournalReviewPanel({ companyId, journal, active, activities, templates, onRevise }: Props) {
  const canSubmitJournal = useAuthStore((state) => state.hasCompanyPermission('COMPANY:journal.submit'));
  const canApproveJournal = useAuthStore((state) => state.hasCompanyPermission('COMPANY:journal.approve'));
  const [historyOpen, setHistoryOpen] = useState(false);
  const mutation = useJournalMutation(companyId, journal.productionCycleId);
  const [note, setNote] = useState('');
  const [showPublished, setShowPublished] = useState(false);
  const { latestRevision: latest, publishedRevision: published } = journal;
  const revision = showPublished && published ? published : latest;
  const template = templates?.get(revision.activityTypeVersionId);
  const { status } = revision;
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
      <div className="flex items-center gap-2">
        <RevisionStatus status={status} />
        <button type="button" title="Lịch sử chỉnh sửa" aria-label="Lịch sử chỉnh sửa" aria-haspopup="dialog"
          className="rounded-md p-2 text-link hover:bg-surface disabled:opacity-50" disabled={busy}
          onClick={(event) => { event.currentTarget.focus(); setHistoryOpen(true); }}>
          <History size={18} aria-hidden="true" />
        </button>
      </div>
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
    <RevisionDetails companyId={companyId} revision={revision} template={template} />
    {historyOpen && <RevisionHistory companyId={companyId} journalId={journal.id} activities={activities}
      onClose={() => setHistoryOpen(false)} />}
    {!active ? <p className="mt-5 text-sm text-on-surface-variant">Chu kỳ đã đóng. Nhật ký chỉ được xem.</p> : !showPublished &&
      <div className="mt-6">
        {status === 'DRAFT' ? canSubmitJournal ? <Button className="min-h-11 w-full" loading={busy} onClick={() => review('submit')}>Gửi duyệt</Button> : null
          : status === 'SUBMITTED' ? canApproveJournal ? <>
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
          </> : <p role="status" className="text-sm text-on-surface-variant">Đang chờ người có quyền duyệt nhật ký kiểm tra.</p> : canSubmitJournal ? <>
            {published ? <>
              <p className="mb-3 text-sm text-on-surface-variant">Nhật ký đã được phê duyệt và công bố. Chỉ tạo bản đính chính khi phát hiện sai sót.</p>
              <Button variant="secondary" className="border border-outline-variant bg-white! px-3! py-2! enabled:hover:bg-surface!"
                disabled={template?.activity.status !== 'ACTIVE'} onClick={onRevise}>Tạo bản đính chính</Button>
            </> : <Button className="min-h-11 w-full" disabled={template?.activity.status !== 'ACTIVE'} onClick={onRevise}>Tạo bản sửa</Button>}
            {template?.activity.status !== 'ACTIVE' && <p className="mt-3 text-sm text-on-surface-variant">
              {template ? 'Loại hoạt động đã ngừng sử dụng.' : 'Chưa tải được mẫu gốc để tạo bản sửa.'}
            </p>}
          </> : null}
      </div>}
  </section>;
}
