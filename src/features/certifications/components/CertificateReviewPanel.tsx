import { parseApiError } from '@core/api/problem';
import { getSessionVersion } from '@core/api/tokens';
import { useAuthStore } from '@core/auth/auth.store';
import { useUiStore } from '@core/ui/ui.store';
import { Button, FormField, IconButton, LoadingSpinner } from '@shared/components';
import { controlClassName } from '@shared/components/formStyles';
import { formatDateTime, formatFileSize } from '@shared/utils/format';
import { Download, ExternalLink, FileText } from 'lucide-react';
import { useEffect, useState } from 'react';
import { certificateFileUrl, useCertificateAction, useCertificatePdf } from '../api/certificates.api';
import { certificateScopeLabels, certificateStatuses, type CertificateRevision, type CertificateView } from '../types';
import { CertificateDialog } from './CertificateForm';

const outline = 'min-h-11 rounded-md! border border-outline-variant bg-white! enabled:hover:bg-surface!';
const dateLabel = (date: string) => date.split('-').reverse().join('/');
const statusColors = {
  DRAFT: 'bg-surface-container-high text-on-surface-variant',
  SUBMITTED: 'bg-primary-container text-link',
  APPROVED: 'bg-emerald-50 text-emerald-800',
  REJECTED: 'bg-red-50 text-error',
  REVOKED: 'bg-red-50 text-error',
};

export function CertificateStatus({ item, revision = item.latestRevision }: {
  item: CertificateView;
  revision?: CertificateRevision;
}) {
  const status = item.status === 'REVOKED' ? 'REVOKED' : revision.reviewStatus;
  const published = item.publishedRevision;
  const today = new Date().toLocaleDateString('sv-SE', { timeZone: 'Asia/Ho_Chi_Minh' });
  const expired = published?.validUntil && published.validUntil < today;
  return <div className="flex flex-wrap gap-1.5">
    <span className={`rounded-md px-3 py-1.5 text-[13px] font-semibold whitespace-nowrap ${statusColors[status]}`}>
      {certificateStatuses[status]}
    </span>
    {published && status !== 'REVOKED' && <span className={`rounded-md px-3 py-1.5 text-[13px] font-semibold ${item.currentlyValid
      ? 'bg-emerald-50 text-emerald-800' : 'bg-primary-container text-link'}`}>
      {published.id !== revision.id && `Bản ${published.revisionNumber} • `}
      {item.currentlyValid ? 'Còn hiệu lực' : expired ? 'Hết hạn' : 'Chưa có hiệu lực'}
    </span>}
  </div>;
}

function CertificateDocument({ companyId, revision }: { companyId: string; revision: CertificateRevision }) {
  const pdf = useCertificatePdf(companyId, revision.fileId);
  const [previewUrl, setPreviewUrl] = useState('');
  const preview = pdf.isSuccess && pdf.data ? previewUrl : '';
  const [opening, setOpening] = useState<'inline' | 'attachment' | null>(null);
  const forbidden = pdf.isError && parseApiError(pdf.error).status === 403;
  useEffect(() => {
    if (!pdf.data) return;
    const url = URL.createObjectURL(pdf.data);
    setPreviewUrl(url);
    return () => URL.revokeObjectURL(url);
  }, [pdf.data]);
  useEffect(() => {
    if (pdf.error) useUiStore.getState().toastError(forbidden ? 'Bạn không có quyền xem PDF chứng nhận.' : 'Không tải được PDF chứng nhận.');
  }, [pdf.error, forbidden]);

  async function openOriginal(disposition: 'inline' | 'attachment') {
    if (opening || forbidden) return;
    const tab = disposition === 'inline' ? window.open('about:blank', '_blank') : null;
    if (disposition === 'inline' && !tab) return useUiStore.getState().toastError('Hãy cho phép mở cửa sổ mới để xem PDF.');
    if (tab) tab.opener = null;
    const session = getSessionVersion();
    setOpening(disposition);
    try {
      const url = await certificateFileUrl(companyId, revision.fileId, disposition);
      if (session !== getSessionVersion()) { tab?.close(); return; }
      if (tab) tab.location.replace(url);
      else {
        const link = document.createElement('a');
        link.href = url;
        link.target = '_blank';
        link.rel = 'noopener noreferrer';
        link.referrerPolicy = 'no-referrer';
        document.body.append(link);
        link.click();
        link.remove();
      }
    } catch (err) {
      tab?.close();
      if (session === getSessionVersion()) useUiStore.getState().toastError(parseApiError(err).status === 403
        ? 'Bạn không có quyền xem hoặc tải PDF chứng nhận.' : 'Không mở được PDF. Vui lòng thử lại.');
    } finally { setOpening(null); }
  }

  return <section className="flex min-w-0 flex-col rounded-md border border-outline-variant bg-white p-4 sm:p-6">
    <header className="mb-6 flex flex-wrap items-center justify-between gap-2">
      <h2 className="text-[19px] font-bold">Tài liệu đính kèm</h2>
      <div className="flex gap-1">
        <IconButton label="Mở PDF gốc trong tab mới" disabled={forbidden || !!opening} loading={opening === 'inline'} onClick={() => void openOriginal('inline')}><ExternalLink aria-hidden="true" /></IconButton>
        <IconButton label="Tải xuống PDF" disabled={forbidden || !!opening} loading={opening === 'attachment'} onClick={() => void openOriginal('attachment')}><Download aria-hidden="true" /></IconButton>
      </div>
    </header>
    <div className="grid h-[42dvh] min-h-64 overflow-hidden rounded-md border border-outline-variant bg-surface md:h-[458px]">
      {pdf.isPending || (pdf.isSuccess && pdf.data && !preview) ? <LoadingSpinner label="Đang tải PDF..." /> : preview ?
        <iframe title="Bản xem trước PDF" src={`${preview}#toolbar=0&navpanes=0&view=FitH`} className="h-full w-full" /> :
        <div className="flex flex-col items-center justify-center gap-4 p-4 text-center text-sm text-on-surface-variant">
          <FileText size={36} aria-hidden="true" />
          {forbidden ? 'Bạn không có quyền xem tệp này.' : <>
            <p>Không thể xem trước. Bạn có thể mở PDF gốc hoặc tải lại.</p>
            <Button variant="secondary" disabled={pdf.isFetching} onClick={() => void pdf.refetch()}>Tải lại PDF</Button>
          </>}
        </div>}
    </div>
    <p className="my-5 text-sm wrap-anywhere text-on-surface-variant">
      {revision.number || revision.name} • Bản {revision.revisionNumber}{pdf.data && ` • ${formatFileSize(pdf.data.size)}`}
    </p>
  </section>;
}

interface Props {
  companyId: string;
  item: CertificateView;
  onClose: () => void;
  onRevise: () => void;
}

const successMessages = {
  submit: 'Đã gửi chứng chỉ để duyệt.',
  approve: 'Đã phê duyệt chứng chỉ.',
  reject: 'Đã từ chối phiên bản chứng chỉ.',
  revoke: 'Đã thu hồi chứng nhận.',
};

export function CertificateReviewPanel({ companyId, item, onClose, onRevise }: Props) {
  const user = useAuthStore((state) => state.actor?.user);
  const canSubmit = useAuthStore((state) => state.hasCompanyPermission('COMPANY:certificate.submit'));
  const canApprove = useAuthStore((state) => state.hasCompanyPermission('COMPANY:certificate.approve'));
  const mutation = useCertificateAction(companyId, item.id);
  const [showPublished, setShowPublished] = useState(false);
  const [note, setNote] = useState('');
  const [revoking, setRevoking] = useState(false);
  const [reason, setReason] = useState('');
  const [reasonError, setReasonError] = useState('');
  const [noteError, setNoteError] = useState('');
  const { latestRevision: latest, publishedRevision: published } = item;
  const separate = published && published.id !== latest.id;
  const revision = separate && showPublished ? published : latest;
  const revoked = item.status === 'REVOKED';
  const reviewing = !revoked && revision.reviewStatus === 'SUBMITTED';
  const busy = mutation.isPending;
  const pending = busy ? mutation.variables.action : null;
  const title = revision.number ? `${revision.name} • ${revision.number}` : revision.name;

  async function act(action: keyof typeof successMessages) {
    if (busy || revoked) return;
    const session = getSessionVersion();
    try {
      await mutation.mutateAsync(action === 'revoke'
        ? { action, revocationReason: reason }
        : { action, revisionId: latest.id, note });
      if (session !== getSessionVersion()) return;
      setNote('');
      setRevoking(false);
      useUiStore.getState().toastSuccess(successMessages[action]);
    } catch (err) {
      if (session !== getSessionVersion()) return;
      const { status, fieldErrors } = parseApiError(err);
      if (status === 400 && fieldErrors.revocationReason) return setReasonError('Vui lòng kiểm tra lại lý do thu hồi.');
      if (status === 400 && fieldErrors.note) return setNoteError('Vui lòng kiểm tra lại ý kiến xét duyệt.');
      useUiStore.getState().toastError(status === 403
        ? action === 'revoke' ? 'Bạn không có quyền thu hồi chứng nhận.'
          : action === 'submit' ? 'Bạn không có quyền gửi chứng nhận.' : 'Bạn không có quyền xét duyệt chứng nhận.'
        : status === 400 ? 'Dữ liệu chứng nhận không hợp lệ.'
        : status === 422 ? 'Chứng nhận không đáp ứng điều kiện thực hiện thao tác này.'
        : status === 409 ? 'Trạng thái chứng nhận đã thay đổi. Vui lòng kiểm tra lại.'
        : status === 404 ? 'Không tìm thấy chứng nhận hoặc phiên bản này.'
        : status === 429 ? 'Bạn thao tác quá nhanh. Vui lòng thử lại sau.'
        : 'Không thể cập nhật chứng nhận. Vui lòng thử lại.');

    }
  }

  function closeRevoke() {
    setRevoking(false);
    setReason('');
    setReasonError('');
  }

  return <>
    <header className="mb-8 flex flex-wrap items-center justify-between gap-4">
      <div className="min-w-0">
        <h1 className="text-3xl font-bold">{reviewing ? 'Xét duyệt chứng chỉ' : 'Chi tiết chứng chỉ'}</h1>
        <p className="mt-3 text-[15px] wrap-anywhere text-on-surface-variant">
          {title} / Phiên bản {revision.revisionNumber}{user?.id === revision.submittedBy && ` • ${user.fullName}`}
        </p>
      </div>
      <Button variant="secondary" className={`${outline} w-full sm:w-[197px]`} disabled={busy} onClick={onClose}>Về danh sách</Button>
    </header>
    {separate && <div className="mb-5 flex flex-wrap gap-3">
      {[latest, published].map((entry) => <button type="button" key={entry.id} disabled={busy}
        aria-pressed={entry.id === revision.id} onClick={() => setShowPublished(entry.id === published.id)}
        className="rounded-md border border-outline-variant bg-white px-4 py-2.5 text-sm font-semibold hover:bg-surface-container-high aria-pressed:bg-primary-container aria-pressed:text-link">
        {entry.id === latest.id ? 'Mới nhất' : revoked ? 'Đã công bố' : 'Đang công bố'} • Bản {entry.revisionNumber}
      </button>)}
    </div>}
    <div className="grid gap-6 md:grid-cols-[minmax(0,398fr)_minmax(0,695fr)] lg:min-h-[min(708px,calc(100dvh-240px))]">
      <CertificateDocument key={revision.fileId} companyId={companyId} revision={revision} />
      <section className="flex min-w-0 flex-col rounded-md border border-outline-variant bg-white p-4 sm:p-6">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-[19px] font-bold">{reviewing ? 'Thông tin chờ xét duyệt' : 'Thông tin chứng chỉ'}</h2>
          <CertificateStatus item={item} revision={revision} />
        </div>
        <dl className="divide-y divide-outline-variant">
          {[
            ['Tên chứng chỉ', revision.name],
            ['Phạm vi chứng nhận', certificateScopeLabels[item.scope]],
            ['Số hiệu', revision.number || '—'],
            ['Đơn vị cấp', revision.issuer],
            ['Phạm vi', revision.scopeDescription],
            ['Hiệu lực', `${dateLabel(revision.validFrom)} – ${revision.validUntil ? dateLabel(revision.validUntil) : 'Không thời hạn'}`],
            ['Trạng thái phiên bản', revoked ? certificateStatuses[revision.reviewStatus] : null],
            ['Thời gian xét duyệt', revision.reviewedAt && formatDateTime(revision.reviewedAt)],
            ['Ý kiến xét duyệt', revision.reviewNote],
          ].map(([label, value]) => value && <div key={label} className="py-3">
            <dt className="text-[13px] text-on-surface-variant">{label}</dt>
            <dd className="mt-1 font-semibold whitespace-pre-wrap wrap-anywhere">{value}</dd>
          </div>)}
        </dl>
        {revoked ? <div className="mt-5 rounded-md bg-red-50 p-4 text-sm text-error">
          <strong>Đã thu hồi • {formatDateTime(item.revokedAt)}</strong>
          <p className="mt-2 whitespace-pre-wrap wrap-anywhere">{item.revocationReason}</p>
        </div> : <>
          {revision.id === latest.id && <div className="mt-auto pt-5">
            {reviewing ? canApprove ? <>
              <FormField id="certificate-note" label="Ý kiến xét duyệt" error={noteError}>
                <textarea id="certificate-note" rows={2} maxLength={2000} className={controlClassName} value={note} disabled={busy}
                  aria-invalid={!!noteError} aria-describedby={noteError ? 'certificate-note-error' : undefined}
                  placeholder="Nhập nhận xét hoặc nội dung cần chỉnh sửa." onChange={(e) => { setNote(e.target.value); setNoteError(''); }} />
              </FormField>
              <div className="mt-6 grid gap-4 sm:grid-cols-[292fr_339fr]">
                <Button variant="secondary" className={outline} disabled={busy} loading={pending === 'reject'} onClick={() => void act('reject')}>Từ chối</Button>
                <Button className="min-h-11" disabled={busy} loading={pending === 'approve'} onClick={() => void act('approve')}>Phê duyệt</Button>
              </div>
            </> : <p role="status" className="text-sm text-on-surface-variant">Đang chờ người có quyền duyệt chứng nhận xử lý.</p>
            : latest.reviewStatus === 'DRAFT'
              ? canSubmit ? <Button className="min-h-11 w-full" loading={pending === 'submit'} onClick={() => void act('submit')}>Gửi duyệt</Button> : null
              : canSubmit ? <Button variant={published ? 'secondary' : 'primary'} className="min-h-11" onClick={onRevise}>Tạo phiên bản mới</Button> : null}
          </div>}
          {revision.id === latest.id && canApprove && <button type="button" className="mt-4 self-end py-1 text-sm font-semibold text-error hover:underline"
            disabled={busy} onClick={() => setRevoking(true)}>Thu hồi chứng nhận</button>}
        </>}
      </section>
    </div>
    {revoking && !revoked && <CertificateDialog title="Thu hồi chứng nhận?"
      description={`Bạn sắp thu hồi toàn bộ chứng nhận “${latest.name}”. Thao tác này không thể hoàn tác. Các phiên bản vẫn được lưu để tra cứu.`}
      busy={busy} onClose={closeRevoke} footer={<>
        <Button variant="secondary" disabled={busy} onClick={closeRevoke}>Hủy</Button>
        <Button variant="danger" loading={pending === 'revoke'} onClick={() => {
          if (!reason.trim()) return setReasonError('Vui lòng nhập lý do thu hồi.');
          void act('revoke');
        }}>Xác nhận thu hồi</Button>
      </>}>
      <FormField id="revoke-reason" label="Lý do thu hồi" required error={reasonError}>
        <textarea id="revoke-reason" required autoFocus value={reason} rows={3} maxLength={2000} disabled={busy}
          className={controlClassName} aria-invalid={!!reasonError} aria-describedby={reasonError ? 'revoke-reason-error' : undefined}
          onChange={(e) => { setReason(e.target.value); setReasonError(''); }} />
      </FormField>
    </CertificateDialog>}
  </>;
}
