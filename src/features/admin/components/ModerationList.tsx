import { getSessionVersion } from '@core/api/tokens';
import { useAuthStore } from '@core/auth/auth.store';
import { useUiStore } from '@core/ui/ui.store';
import { Badge } from '@shared/components/Badge';
import { ConfirmModal } from '@shared/components/ConfirmModal';
import { IconButton } from '@shared/components/IconButton';
import { Input } from '@shared/components/Input';
import { Select } from '@shared/components/Select';
import { Table, type TableColumn } from '@shared/components/Table';
import { useDebouncedValue } from '@shared/hooks/useDebouncedValue';
import { useServerPagination } from '@shared/hooks/useServerPagination';
import { formatDateTime } from '@shared/utils/format';
import { Ban, RotateCcw, Search } from 'lucide-react';
import { useEffect, useState } from 'react';
import { useAdminMutation, useModeration } from '../api/admin.api';
import { adminError } from '../api/admin.errors';
import type { AdminCompany, AdminUser } from '../types';
import { AdminQueryError } from './AdminQueryError';

const statusLabels: Record<string, string> = { ACTIVE: 'Hoạt động', SUSPENDED: 'Tạm khóa', ARCHIVED: 'Đã lưu trữ', DISABLED: 'Đã vô hiệu hóa' };
export function ModerationList({ kind }: { kind: 'companies' | 'users' }) {
  const userId = useAuthStore((state) => state.actor?.user.id);
  const [draft, setDraft] = useState('');
  const keyword = useDebouncedValue(draft.trim(), 350);
  const [status, setStatus] = useState('');
  const [page, setPage] = useServerPagination({ keyword, status });
  const [selected, setSelected] = useState<AdminCompany | AdminUser | null>(null);
  const query = useModeration(kind, keyword, status, page);
  const mutation = useAdminMutation();
  useEffect(() => { if (query.data && page >= query.data.totalPages) setPage(Math.max(0, query.data.totalPages - 1)); }, [query.data, page]);
  const columns: TableColumn<AdminCompany | AdminUser>[] = [
    { key: 'identity', title: kind === 'companies' ? 'Công ty' : 'Tài khoản', className: 'min-w-52 max-w-80', render: (item) => <div className="break-words"><p className="font-semibold">{'name' in item ? item.name : item.fullName}</p><p className="mt-1 break-all text-xs text-on-surface-variant">{'taxCode' in item ? item.taxCode || 'Chưa có mã số thuế' : item.email}</p><p className="mt-1 select-all break-all text-xs text-on-surface-variant">{item.id}</p></div> },
    { key: 'owner', title: kind === 'companies' ? 'Chủ sở hữu' : 'Công ty / Vai trò hệ thống', className: 'min-w-52 max-w-72', render: (item) => 'ownerEmail' in item ? <div className="break-words"><p>{item.ownerFullName}</p><p className="mt-1 break-all text-xs text-on-surface-variant">{item.ownerEmail}</p></div> : <div className="break-words"><p>{item.companyName || 'Chưa có công ty'}</p>{!!item.systemRoles.length && <p className="mt-1 text-xs text-link">{item.systemRoles.join(', ')}</p>}<p className="mt-1 text-xs text-on-surface-variant">{item.emailVerifiedAt ? 'Email đã xác minh' : 'Email chưa xác minh'}</p></div> },
    { key: 'status', title: 'Trạng thái', className: 'whitespace-nowrap', render: (item) => <Badge variant={item.status === 'ACTIVE' ? 'success' : item.status === 'SUSPENDED' ? 'warning' : 'neutral'}>{statusLabels[item.status]}</Badge> },
    { key: 'created', title: 'Ngày tạo', className: 'min-w-36', render: (item) => formatDateTime(item.createdAt) },
    { key: 'actions', title: 'Thao tác', className: "whitespace-nowrap", render: (item) => kind === 'users' && item.id === userId ? <span className="text-xs text-on-surface-variant">Tài khoản của bạn</span> : ['ACTIVE', 'SUSPENDED'].includes(item.status) ? <IconButton label={item.status === 'ACTIVE' ? 'Tạm khóa' : 'Mở khóa'} variant={item.status === 'ACTIVE' ? 'danger' : 'primary'} disabled={mutation.isPending} onClick={() => setSelected(item)}>{item.status === 'ACTIVE' ? <Ban aria-hidden="true" /> : <RotateCcw aria-hidden="true" />}</IconButton> : '—' },
  ];
  const confirm = async () => {
    if (!selected || mutation.isPending) return;
    const session = getSessionVersion(), active = selected.status !== 'ACTIVE';
    try {
      const result = await mutation.mutateAsync({ type: kind, id: selected.id, active });
      if (result.current) useUiStore.getState().toastSuccess(`Đã ${active ? 'mở khóa' : 'tạm khóa'} ${kind === 'companies' ? 'công ty' : 'tài khoản'}.`);
    } catch (error) { if (session === getSessionVersion()) useUiStore.getState().toastError(adminError(error)); }
    finally { if (session === getSessionVersion()) setSelected(null); }
  };
  return <section className="rounded-md border border-outline-variant bg-surface-container-low p-4 sm:p-6">
    <div role="search" aria-label="Lọc danh sách quản trị" className="mb-6 grid gap-3 sm:grid-cols-[minmax(0,1fr)_200px]">
      <div className="relative"><Input type="search" aria-label="Từ khóa" placeholder={kind === 'companies' ? 'Tên công ty hoặc mã số thuế' : 'Tên hoặc email người dùng'} className="ps-11" maxLength={100} value={draft} onChange={(event) => setDraft(event.target.value)} /><Search size={18} aria-hidden="true" className="pointer-events-none absolute left-3.5 top-4 text-on-surface-variant" /></div>
      <Select aria-label="Trạng thái" value={status} placeholder="" options={[{ value: '', label: 'Tất cả trạng thái' }, ...['ACTIVE', 'SUSPENDED', kind === 'companies' ? 'ARCHIVED' : 'DISABLED'].map((value) => ({ value, label: statusLabels[value] }))]} onChange={(event) => { setPage(0); setStatus(event.target.value); }} />
    </div>
    {query.isError ? <AdminQueryError error={query.error} onRetry={() => void query.refetch()} /> : <Table caption={kind === 'companies' ? 'Danh sách công ty hệ thống' : 'Danh sách tài khoản hệ thống'} columns={columns} dataSource={query.data?.content ?? []} rowKey={(item) => item.id} loading={query.isPending} emptyText="Không có kết quả phù hợp." pagination={{ page, totalPages: query.data?.totalPages ?? 0, onPageChange: setPage }} />}
    <ConfirmModal isOpen={Boolean(selected)} title={selected?.status === 'ACTIVE' ? 'Tạm khóa?' : 'Mở khóa?'} description={selected ? `${'name' in selected ? selected.name : selected.email}: ${selected.status === 'ACTIVE' ? kind === 'companies' ? 'Các thành viên sẽ mất quyền truy cập nghiệp vụ của công ty cho đến khi được mở khóa.' : 'Mọi phiên đăng nhập sẽ bị thu hồi. Người dùng không thể đăng nhập đến khi được mở khóa.' : 'Khôi phục trạng thái hoạt động.'}` : ''} confirmLabel={selected?.status === 'ACTIVE' ? 'Tạm khóa' : 'Mở khóa'} variant={selected?.status === 'ACTIVE' ? 'danger' : 'primary'} isPending={mutation.isPending} onClose={() => setSelected(null)} onConfirm={() => void confirm()} />
  </section>;
}
