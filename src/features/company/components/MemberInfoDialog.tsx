import { useEffect, useId, useRef } from 'react';
import { Copy, X } from 'lucide-react';
import { useUiStore } from '@core/ui/ui.store';
import { Avatar } from '@shared/components/Avatar';
import { Badge } from '@shared/components/Badge';
import { Button } from '@shared/components/Button';
import { formatDateTime } from '@shared/utils/format';
import type { CompanyMember, OwnershipTransferView } from '../types';
import { CompanyStatus } from './CompanyStatus';

const genderLabels: Record<string, string> = {
  MALE: 'Nam',
  FEMALE: 'Nữ',
  OTHER: 'Khác',
};

const userStatusLabels: Record<string, string> = {
  ACTIVE: 'Hoạt động',
  SUSPENDED: 'Tạm đình chỉ',
  LOCKED: 'Đã khóa',
};

export function MemberInfoDialog({ member, isOwner, isSelf, pendingTransfer, onClose }: {
  member: CompanyMember;
  isOwner: boolean;
  isSelf: boolean;
  pendingTransfer?: OwnershipTransferView;
  onClose: () => void;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  useEffect(() => {
    const dialog = ref.current!;
    const previous = document.activeElement as HTMLElement | null;
    if (!dialog.open) dialog.showModal();
    return () => {
      if (dialog.open) dialog.close();
      if (previous?.isConnected) previous.focus();
    };
  }, []);

  const copy = async (value: string, label: string) => {
    try {
      await navigator.clipboard.writeText(value);
      useUiStore.getState().toastSuccess(`Đã sao chép ${label}.`);
    } catch {
      useUiStore.getState().toastError(`Chưa thể sao chép. Bạn có thể chọn và sao chép ${label} bên dưới.`);
    }
  };

  const userStatus = member.user_status ? (userStatusLabels[member.user_status] ?? member.user_status) : 'Hoạt động';
  const genderLabel = member.gender ? (genderLabels[member.gender] ?? member.gender) : 'Chưa cập nhật';

  return (
    <dialog
      ref={ref}
      aria-labelledby={titleId}
      onCancel={(event) => { event.preventDefault(); onClose(); }}
      className="relative m-auto max-h-[calc(100dvh-32px)] w-[min(700px,calc(100vw-32px))] max-w-none overflow-y-auto rounded-md border border-outline-strong bg-surface-container-low p-6 text-on-surface backdrop:bg-inverse-surface/40 sm:p-8"
    >
      <button
        type="button"
        aria-label="Đóng thông tin nhân viên"
        onClick={onClose}
        autoFocus
        className="absolute right-4 top-4 grid size-11 place-items-center rounded-md hover:bg-surface"
      >
        <X size={20} aria-hidden="true" />
      </button>

      <header className="flex flex-wrap items-center gap-5 pe-12">
        <Avatar name={member.full_name} src={member.avatar_url} size="xl" />
        <div className="min-w-0 flex-1 basis-52">
          <h2 id={titleId} className="break-words text-2xl font-bold">{member.full_name}</h2>
          <p className="mt-1 break-all text-sm text-on-surface-variant">{member.email}</p>
          <div className="mt-3 flex flex-wrap items-center gap-2">
            <CompanyStatus status={member.status} />
            {isOwner && <Badge variant="warning" size="sm">Chủ sở hữu</Badge>}
            {isSelf && <Badge variant="neutral" size="sm">Bạn</Badge>}
            {pendingTransfer?.toUserId === member.user_id && <Badge variant="warning" size="sm">Chờ nhận quyền sở hữu</Badge>}
          </div>
        </div>
      </header>

      <section className="mt-7 border-t border-outline-variant pt-6" aria-label="Thông tin cá nhân">
        <h3 className="text-base font-bold">Thông tin cá nhân</h3>
        <dl className="mt-4 grid min-w-0 gap-5 sm:grid-cols-2">
          <div className="min-w-0">
            <dt className="text-sm text-on-surface-variant">Email</dt>
            <dd className="mt-1.5 flex flex-wrap items-center gap-2">
              <span className="break-all font-semibold">{member.email}</span>
              {member.email_verified_at !== undefined && (
                member.email_verified_at
                  ? <Badge variant="success" size="sm" title={`Xác minh lúc ${formatDateTime(member.email_verified_at)}`}>Đã xác minh</Badge>
                  : <Badge variant="warning" size="sm">Chưa xác minh</Badge>
              )}
            </dd>
          </div>
          <div>
            <dt className="text-sm text-on-surface-variant">Số điện thoại</dt>
            <dd className="mt-1.5 break-words font-semibold">{member.phone || 'Chưa cập nhật'}</dd>
          </div>
          <div>
            <dt className="text-sm text-on-surface-variant">Giới tính</dt>
            <dd className="mt-1.5 font-semibold">{genderLabel}</dd>
          </div>
          <div>
            <dt className="text-sm text-on-surface-variant">Trạng thái tài khoản</dt>
            <dd className="mt-1.5 font-semibold">{userStatus}</dd>
          </div>
          <div>
            <dt className="text-sm text-on-surface-variant">Ngày tạo tài khoản</dt>
            <dd className="mt-1.5 font-semibold">{member.user_created_at ? formatDateTime(member.user_created_at) : '—'}</dd>
          </div>
          <div className="sm:col-span-2">
            <dt className="text-sm text-on-surface-variant">Mã người dùng (UUID)</dt>
            <dd className="mt-1.5 flex flex-wrap items-center gap-3">
              <span className="select-all break-all font-mono text-sm">{member.user_id}</span>
              <Button variant="secondary" onClick={() => void copy(member.user_id, 'mã người dùng')} aria-label="Sao chép mã người dùng">
                <Copy size={16} aria-hidden="true" />Sao chép
              </Button>
            </dd>
          </div>
        </dl>
      </section>

      <section className="mt-7 border-t border-outline-variant pt-6" aria-label="Thông tin trong công ty">
        <h3 className="text-base font-bold">Thông tin trong công ty</h3>
        <dl className="mt-4 grid min-w-0 gap-5 sm:grid-cols-2">
          <div>
            <dt className="text-sm text-on-surface-variant">Trạng thái nhân viên</dt>
            <dd className="mt-1.5"><CompanyStatus status={member.status} /></dd>
          </div>
          <div>
            <dt className="text-sm text-on-surface-variant">Ngày tham gia</dt>
            <dd className="mt-1.5 font-semibold">{formatDateTime(member.joined_at)}</dd>
          </div>
          {member.left_at && (
            <div>
              <dt className="text-sm text-on-surface-variant">Ngày rời công ty</dt>
              <dd className="mt-1.5 font-semibold">{formatDateTime(member.left_at)}</dd>
            </div>
          )}
          <div className="sm:col-span-2">
            <dt className="text-sm text-on-surface-variant">Mã thành viên (UUID)</dt>
            <dd className="mt-1.5 select-all break-all font-mono text-sm">{member.id}</dd>
          </div>
          <div className="sm:col-span-2">
            <dt className="text-sm text-on-surface-variant">Vai trò công ty</dt>
            <dd className="mt-2">
              {member.roles?.length ? (
                <div className="flex flex-wrap gap-2">
                  {member.roles.map((role) => (
                    <Badge key={role.id} variant={role.is_system_default ? 'warning' : 'neutral'} size="sm">
                      {role.name}{role.status === 'INACTIVE' ? ' (Ngừng hoạt động)' : ''}
                    </Badge>
                  ))}
                </div>
              ) : (
                <span className="text-sm text-on-surface-variant">Chưa gán vai trò</span>
              )}
            </dd>
          </div>
          <div className="sm:col-span-2">
            <dt className="text-sm text-on-surface-variant">Không gian làm việc đang tham gia</dt>
            <dd className="mt-2">
              {member.workspaces?.length ? (
                <ul className="space-y-2">
                  {member.workspaces.map((ws) => (
                    <li key={ws.workspace_id} className="rounded-md border border-outline-variant bg-surface p-3">
                      <p className="break-words font-semibold">{ws.workspace_name}</p>
                      <div className="mt-2 flex flex-wrap gap-2">
                        {ws.roles?.length ? ws.roles.map((role) => (
                          <Badge key={role.id} variant="neutral" size="sm">
                            {role.name}{role.status === 'INACTIVE' ? ' (Ngừng hoạt động)' : ''}
                          </Badge>
                        )) : (
                          <span className="text-xs text-on-surface-variant">Chưa gán vai trò</span>
                        )}
                      </div>
                    </li>
                  ))}
                </ul>
              ) : (
                <span className="text-sm text-on-surface-variant">Chưa tham gia không gian làm việc nào.</span>
              )}
            </dd>
          </div>
        </dl>
      </section>

      <div className="mt-7 flex justify-end border-t border-outline-variant pt-5">
        <Button variant="secondary" onClick={onClose}>Đóng</Button>
      </div>
    </dialog>
  );
}
