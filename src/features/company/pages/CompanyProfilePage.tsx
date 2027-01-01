import { useEffect, useState } from 'react';
import { History, Store } from 'lucide-react';
import { getSessionVersion } from '@core/api/tokens';
import { useAuthStore } from '@core/auth/auth.store';
import { useUiStore } from '@core/ui/ui.store';
import { Button } from '@shared/components/Button';
import { Badge } from '@shared/components/Badge';
import { LoadingSpinner } from '@shared/components/LoadingSpinner';
import { PageHeader } from '@shared/components/PageHeader';
import { ConfirmModal } from '@shared/components/ConfirmModal';
import { useCompanyQuery } from '../api/company.queries';
import { companyError } from '../api/company.errors';
import { useOwnershipMutation, useOwnershipTransfers, type OwnershipAction } from '../api/ownership.api';
import { CompanyProfileForm } from '../components/CompanyProfileForm';
import { CompanyQueryError } from '../components/CompanyQueryError';
import { CompanyStatus } from '../components/CompanyStatus';
import { MemberList } from '../components/MemberList';
import { JoinRequestList } from '../components/JoinRequestList';
import { LeaveCompanyButton } from '../components/LeaveCompanyButton';
import { OwnershipHistoryDialog, OwnershipTransferPanel } from '../components/OwnershipTransferPanel';
import type { CompanyMember } from '../types';

const successMessages: Record<OwnershipAction['type'], string> = {
  create: 'Đã gửi yêu cầu chuyển quyền sở hữu. Người nhận có 72 giờ để phản hồi.',
  accept: 'Đã nhận quyền sở hữu công ty.',
  reject: 'Đã từ chối nhận quyền sở hữu.',
  cancel: 'Đã hủy yêu cầu chuyển quyền sở hữu.',
};

export function CompanyProfilePage() {
  const actor = useAuthStore((state) => state.actor);
  const companyId = actor?.company?.companyId ?? '';
  const query = useCompanyQuery(companyId);
  const [editing, setEditing] = useState(false);
  const [historyOpen, setHistoryOpen] = useState(false);
  const [confirmation, setConfirmation] = useState<{ action: OwnershipAction; title: string; description: string; label: string } | null>(null);
  const mutation = useOwnershipMutation(companyId);
  const transfers = useOwnershipTransfers(companyId, query.data?.ownerUserId, mutation.isPending);
  const pending = transfers.pending;
  const ownershipBusy = mutation.isPending || transfers.isFetching || !transfers.isSuccess;
  const company = query.data;
  const userId = actor?.user.id;
  const isOwner = actor?.company?.owner && company?.ownerUserId === userId;
  useEffect(() => {
    if (transfers.isError) useUiStore.getState().toastError(companyError(transfers.error));
  }, [transfers.isError, transfers.error]);
  const propose = (member: CompanyMember) => {
    if (!company || !isOwner || company.status !== 'ACTIVE' || ownershipBusy || pending
      || member.status !== 'ACTIVE' || member.left_at || member.user_id === company.ownerUserId) return;
    setConfirmation({
      action: { type: 'create', toUserId: member.user_id }, title: 'Gửi yêu cầu chuyển quyền?', label: 'Gửi yêu cầu',
      description: `Chuyển quyền sở hữu ${company.name} cho ${member.full_name} (${member.email}). Quyền chỉ thay đổi sau khi người nhận chấp nhận trong 72 giờ. Khi đó, bạn sẽ mất vai trò Chủ sở hữu mặc định.`,
    });
  };
  const resolve = (type: 'accept' | 'reject' | 'cancel') => {
    if (!pending || !company || ownershipBusy) return;
    const copy = {
      accept: { title: 'Nhận quyền sở hữu công ty?', label: 'Chấp nhận chuyển quyền', description: `Bạn sẽ trở thành chủ sở hữu ${company.name} và nhận vai trò Chủ sở hữu mặc định. ${pending.fromUserName} sẽ mất vai trò mặc định này; các vai trò khác được giữ nguyên.` },
      reject: { title: 'Từ chối nhận quyền sở hữu?', label: 'Từ chối', description: `Từ chối yêu cầu từ ${pending.fromUserName}. Quyền sở hữu công ty sẽ được giữ nguyên.` },
      cancel: { title: 'Hủy yêu cầu chuyển quyền?', label: 'Hủy yêu cầu', description: `Hủy yêu cầu gửi đến ${pending.toUserName}. Quyền sở hữu công ty sẽ được giữ nguyên.` },
    };
    setConfirmation({ action: { type, transferId: pending.id }, ...copy[type] });
  };
  const confirm = async () => {
    if (!confirmation || mutation.isPending) return;
    const { action } = confirmation;
    const createUnavailable = action.type === 'create' && (!isOwner || company?.status !== 'ACTIVE' || Boolean(pending) || !transfers.isSuccess);
    const resolvedOrExpired = action.type !== 'create' && (!pending || pending.id !== action.transferId || Date.parse(pending.expiresAt) <= Date.now());
    if (createUnavailable || resolvedOrExpired) {
      setConfirmation(null);
      useUiStore.getState().toastError('Quyền hoặc yêu cầu chuyển quyền đã thay đổi. Vui lòng kiểm tra lại.');
      void transfers.refetch();
      return;
    }
    const session = getSessionVersion();
    try {
      const current = await mutation.mutateAsync(action);
      if (current && session === getSessionVersion()) useUiStore.getState().toastSuccess(successMessages[action.type]);
    } catch (error) {
      if (session === getSessionVersion()) useUiStore.getState().toastError(companyError(error, 'Chưa thể xử lý yêu cầu chuyển quyền. Vui lòng thử lại.'));
    } finally {
      if (session === getSessionVersion()) setConfirmation(null);
    }
  };
  if (query.isError) return <CompanyQueryError error={query.error} onRetry={() => void query.refetch()} />;
  if (!company) return <LoadingSpinner label="Đang tải hồ sơ công ty..." />;
  return <div>
    <PageHeader title="Quản lý công ty" description="Quản lý thông tin, thành viên và xét duyệt yêu cầu gia nhập." />
    <section aria-label="Thông tin công ty" className="mb-6 flex flex-wrap items-center gap-5 rounded-md border border-outline-variant bg-surface-container-low p-6 sm:p-7">
      <div className="grid size-14 shrink-0 place-items-center rounded-md bg-primary-container text-link"><Store size={28} aria-hidden="true" /></div>
      <div className="min-w-0 flex-1 basis-60"><h2 className="break-words text-2xl font-bold">{company.name}</h2><p className="mt-3 break-all text-sm text-on-surface-variant">MST: {company.taxCode || 'Chưa cập nhật'}</p><p className="mt-2 break-all text-xs text-on-surface-variant">Mã công ty: {company.id}</p></div>
      <div className="flex flex-wrap items-center gap-3"><CompanyStatus status={company.status} />{actor?.company?.owner && <Badge variant="warning">Chủ sở hữu</Badge>}</div>
      <div className="ml-auto flex max-w-full flex-wrap items-start gap-3">
        <Button variant="secondary" className="min-h-11 sm:min-w-40" onClick={() => setEditing(true)}>Chỉnh sửa</Button>
        <Button variant="secondary" className="min-h-11" aria-label="Lịch sử chuyển quyền" title="Lịch sử chuyển quyền" aria-haspopup="dialog" aria-expanded={historyOpen} onClick={() => setHistoryOpen(true)}><History size={20} aria-hidden="true" /></Button>
        <LeaveCompanyButton key={`${companyId}-leave`} companyId={companyId} companyName={company.name} />
      </div>
    </section>
    <OwnershipTransferPanel pending={pending} userId={userId} busy={ownershipBusy} onAction={resolve} />
    <div className="grid min-w-0 items-start gap-6 xl:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
      <MemberList key={`${companyId}-members`} companyId={companyId} ownerUserId={company.ownerUserId} companyStatus={company.status} pendingTransfer={pending} ownershipBusy={ownershipBusy} onTransferOwnership={propose} />
      <JoinRequestList key={`${companyId}-requests`} companyId={companyId} />
    </div>
    {historyOpen && <OwnershipHistoryDialog query={transfers} busy={mutation.isPending} onClose={() => setHistoryOpen(false)} />}
    <ConfirmModal isOpen={Boolean(confirmation)} title={confirmation?.title ?? ''} description={confirmation?.description ?? ''} confirmLabel={confirmation?.label} cancelLabel="Quay lại" variant={confirmation?.action.type === 'reject' || confirmation?.action.type === 'cancel' ? 'danger' : 'primary'} isPending={mutation.isPending} onClose={() => setConfirmation(null)} onConfirm={() => void confirm()} />
    {editing && <CompanyProfileForm key={`${companyId}-profile`} company={company} onClose={() => setEditing(false)} />}
  </div>;
}
