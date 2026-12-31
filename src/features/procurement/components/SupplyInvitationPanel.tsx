import { useEffect, useRef, useState } from 'react';
import { useForm } from 'react-hook-form';
import { Link } from 'react-router-dom';
import { useAuthStore } from '@core/auth/auth.store';
import { createIdempotencyKey } from '@core/api/idempotency';
import { getSessionVersion } from '@core/api/tokens';
import { parseApiError } from '@core/api/problem';
import { useUiStore } from '@core/ui/ui.store';
import { Button, ConfirmModal, Input, LoadingSpinner, Pagination, Select, Table, type TableColumn } from '@shared/components';
import { formatCurrencyVnd, formatDateTime, formatQuantity } from '@shared/utils/format';
import { invitationError, useAcceptedInvitationAward, useInvitationMutation, useInvitations, useSupplyCandidates } from '../api/invitations.api';
import { shippingOptions, type InvitationAction, type OrderScope, type SupplyInvitation, type SupplyOrder } from '../types';

const statuses = { PENDING: 'Chờ phản hồi', ACCEPTED: 'Đã chấp nhận', REJECTED: 'Đã từ chối', CANCELLED: 'Đã hủy', EXPIRED: 'Hết hạn' };
type Fields = { company: string; product: string; price: string; expiry: string };
type Confirm = { action: 'accept' | 'reject' | 'cancel'; item: SupplyInvitation };

export function SupplyInvitationPanel({ scope, order, canManage }: {
  scope: OrderScope; order: SupplyOrder; canManage: boolean;
}) {
  const [page, setPage] = useState(0);
  const [now, setNow] = useState(Date.now);
  const [confirm, setConfirm] = useState<Confirm | null>(null);
  const canRespond = useAuthStore((s) => !!s.actor?.bundles.includes('SUPPLY'));
  const invitations = useInvitations(scope, order.id, page);
  const latestInvitations = useInvitations(scope, order.id, 0);
  const candidates = useSupplyCandidates(scope, true);
  const mutation = useInvitationMutation(scope, order.id);
  const award = useAcceptedInvitationAward(scope, order.id, order.status === 'AWARDED' || order.status === 'COMPLETED');
  const attempt = useRef<{ body: string; key: string } | null>(null);
  const acceptKeys = useRef(new Map<string, string>());
  const { register, watch, setValue, handleSubmit, setError, formState: { errors } } = useForm<Fields>({
    defaultValues: { company: '', product: '', price: '', expiry: '' },
  });
  const fields = watch();
  const mappings = candidates.data ?? [];
  const eligible = mappings.filter((m) => m.status === 'APPROVED' && m.workspaceProductId === order.workspaceProductId
    && m.supplierProductStatus === 'ACTIVE' && m.workspaceProductStatus === 'ACTIVE');
  const companies = [...new Map(eligible.map((m) => [m.supplierCompanyId, m.supplierCompanyName])).entries()];
  const products = eligible.filter((m) => m.supplierCompanyId === fields.company);
  const busy = mutation.isPending;
  const open = order.status === 'OPEN_DIRECT';
  const rows = invitations.data?.content ?? [];
  const pending = [...(latestInvitations.data?.content ?? []), ...rows]
    .some((i) => i.status === 'PENDING' && Date.parse(i.expiresAt) > now);
  const total = Number(fields.price.replace(',', '.')) * order.requestedQuantity;
  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(timer);
  }, []);
  const error = invitations.error || candidates.error || award.error;
  useEffect(() => {
    if (error) useUiStore.getState().toastError(invitationError(error));
  }, [error]);

  function execute(input: InvitationAction) {
    mutation.mutate(input, {
      onSuccess: (_, action, session) => {
        if (session !== getSessionVersion()) return;
        setConfirm(null);
        if (action.action === 'invite') setPage(0);
        const message = { invite: 'Đã gửi lời mời cung cấp.', accept: 'Đã chấp nhận lời mời và tạo lô hàng.',
          reject: 'Đã từ chối lời mời.', cancel: 'Đã hủy lời mời.' };
        useUiStore.getState().toastSuccess(message[action.action]);
      },
      onError: (error, action, session) => {
        if (session !== getSessionVersion()) return;
        const problem = parseApiError(error);
        if (action.action === 'invite' && problem.status === 400) {
          const map = { supplierCompanyId: 'company', supplierProductId: 'product', offeredUnitPrice: 'price', expiresAt: 'expiry' } as const;
          let first = true;
          for (const [key, field] of Object.entries(map)) if (problem.fieldErrors[key]) {
            setError(field, { message: 'Vui lòng kiểm tra lại giá trị này.' }, { shouldFocus: first });
            first = false;
          }
          if (!first) return;
        }
        setConfirm(null);
        useUiStore.getState().toastError(invitationError(error));
      },
    });
  }

  function send(data: Fields) {
    if (busy) return;
    const mapping = eligible.find((m) => m.supplierCompanyId === data.company && m.supplierProductId === data.product);
    if (!mapping) return setError('product', { message: 'Chọn sản phẩm có liên kết đã duyệt.' }, { shouldFocus: true });
    const payload = { supplierCompanyId: data.company, supplierProductId: data.product,
      offeredUnitPrice: Number(data.price.replace(',', '.')), expiresAt: new Date(data.expiry + '+07:00').toISOString() };
    const body = JSON.stringify(payload);
    if (attempt.current?.body !== body) attempt.current = { body, key: createIdempotencyKey('supply-invite') };
    execute({ action: 'invite', payload, attemptKey: attempt.current.key });
  }

  function respond() {
    if (!confirm || busy) return;
    const { action, item } = confirm;
    if (action !== 'cancel' && Date.parse(item.expiresAt) <= Date.now()) {
      setConfirm(null);
      useUiStore.getState().toastError('Lời mời đã hết hạn. Vui lòng tải lại danh sách.');
      void invitations.refetch();
      return;
    }
    if (action === 'accept') {
      let key = acceptKeys.current.get(item.id);
      if (!key) { key = createIdempotencyKey('supply-accept'); acceptKeys.current.set(item.id, key); }
      execute({ action, id: item.id, attemptKey: key });
    } else execute({ action, id: item.id });
  }

  const columns: TableColumn<SupplyInvitation>[] = [
    { key: 'supplier', title: 'Nhà cung cấp / Sản phẩm', render: (i) => {
      const m = mappings.find((m) => m.supplierCompanyId === i.supplierCompanyId && m.supplierProductId === i.supplierProductId);
      return <div className="max-w-72 wrap-anywhere"><strong>{m?.supplierCompanyName ?? i.supplierCompanyId}</strong>
        <p className="mt-1 text-sm text-on-surface-variant">{m ? m.supplierProductCode + ' • ' + m.supplierProductName : i.supplierProductId}</p></div>;
    } },
    { key: 'price', title: 'Đơn giá', render: (i) => formatCurrencyVnd(i.offeredUnitPrice) },
    { key: 'expiry', title: 'Hạn phản hồi', render: (i) => formatDateTime(i.expiresAt) },
    { key: 'status', title: 'Trạng thái', render: (i) => <span className="rounded bg-surface-container-high px-2 py-1 text-sm">
      {i.status === 'PENDING' && Date.parse(i.expiresAt) <= now ? statuses.EXPIRED : statuses[i.status]}</span> },
    { key: 'actions', title: 'Thao tác', render: (i) => {
      const active = open && i.status === 'PENDING' && Date.parse(i.expiresAt) > now;
      return <div className="flex flex-wrap gap-2">
        {active && canManage && <Button variant="secondary" disabled={busy}
          onClick={() => setConfirm({ action: 'cancel', item: i })}>Hủy lời mời</Button>}
        {active && canRespond && i.supplierCompanyId === scope.companyId && <>
          <Button variant="secondary" disabled={busy} onClick={() => setConfirm({ action: 'reject', item: i })}>Từ chối</Button>
          <Button disabled={busy} onClick={() => setConfirm({ action: 'accept', item: i })}>Chấp nhận lời mời</Button>
        </>}
        {i.respondedAt && <span className="text-sm text-on-surface-variant">{formatDateTime(i.respondedAt)}</span>}
      </div>;
    } },
  ];
  const forbidden = invitations.error && parseApiError(invitations.error).status === 403;
  return <section className="mt-6 space-y-6" aria-label="Mời cung cấp trực tiếp">
    {canManage && open && <form noValidate onSubmit={handleSubmit(send)} className="grid items-start gap-5 xl:grid-cols-[minmax(0,2fr)_minmax(280px,1.3fr)]">
      <fieldset disabled={busy || pending} className="min-w-0 space-y-5 rounded-md border border-outline-variant bg-white p-4 sm:p-6">
        <h2 className="text-lg font-semibold">Điều kiện mời</h2>
        {candidates.isPending ? <LoadingSpinner label="Đang tải liên kết sản phẩm..." /> : candidates.isError
          ? <p className="text-sm text-on-surface-variant">{parseApiError(candidates.error).status === 403 ? 'Bạn không có quyền xem liên kết sản phẩm.' : 'Chưa tải được liên kết sản phẩm.'}</p>
          : <>
            <Select label="Nhà cung cấp" required placeholder="Chọn nhà cung cấp" {...register('company', { required: 'Chọn nhà cung cấp.',
              onChange: () => setValue('product', '') })} error={errors.company?.message}
              options={companies.map(([value, label]) => ({ value, label }))} />
            <Select label="Sản phẩm đã liên kết" required placeholder="Chọn sản phẩm" {...register('product', { required: 'Chọn sản phẩm.' })}
              error={errors.product?.message} options={products.map((m) => ({ value: m.supplierProductId, label: m.supplierProductCode + ' • ' + m.supplierProductName }))} />
            {!eligible.length && <p className="text-sm text-on-surface-variant">Chưa có sản phẩm đang hoạt động được duyệt liên kết với sản phẩm của đơn này.</p>}
          </>}
        <div className="grid gap-4 sm:grid-cols-2">
          <Input label={'Đơn giá (đ/' + (order.productSnapshot.unitCode ?? 'đơn vị') + ')'} required inputMode="decimal" {...register('price', {
            validate: (v) => /^\d{1,16}([.,]\d{1,2})?$/.test(v.trim()) && Number(v.replace(',', '.')) > 0 || 'Nhập đơn giá lớn hơn 0, tối đa 2 chữ số thập phân.',
          })} error={errors.price?.message} />
          <Input label="Hạn phản hồi" type="datetime-local" required hint="Giờ Việt Nam (GMT+7)" {...register('expiry', {
            validate: (v) => !!v && Date.parse(v + '+07:00') > Date.now() || 'Chọn hạn phản hồi trong tương lai.',
          })} error={errors.expiry?.message} />
        </div>
      </fieldset>
      <aside className="min-w-0 space-y-5 rounded-md border border-outline-variant bg-white p-4 sm:p-6">
        <h2 className="text-lg font-semibold">Tổng đề nghị</h2>
        <p className="text-3xl font-bold wrap-anywhere">{formatCurrencyVnd(Number.isFinite(total) ? total : 0)}</p>
        <dl className="divide-y divide-outline-variant text-sm">
          {[['Khối lượng', formatQuantity(order.requestedQuantity, order.productSnapshot.unitCode)],
            ['Hạn giao', formatDateTime(order.deliveryDeadline)], ['Giao hàng', shippingOptions[order.shippingResponsibility]]].map(([label, value]) =>
            <div key={label} className="flex justify-between gap-3 py-4"><dt className="text-on-surface-variant">{label}</dt><dd className="text-right font-semibold">{value}</dd></div>)}
        </dl>
        {pending && <p role="status" className="text-sm text-on-surface-variant">Đang chờ nhà cung cấp phản hồi lời mời hiện tại.</p>}
        <Button type="submit" className="min-h-11 w-full" loading={busy && mutation.variables?.action === 'invite'}
          disabled={busy || pending || !latestInvitations.isSuccess || !invitations.isSuccess || !candidates.isSuccess || !eligible.length}>Gửi lời mời</Button>
      </aside>
    </form>}
    <div className="overflow-hidden rounded-md border border-outline-variant bg-white">
      <h2 className="p-4 text-lg font-semibold sm:p-6">{canManage ? 'Lời mời trước đó' : 'Lời mời cung cấp'}</h2>
      {forbidden ? <p className="px-6 pb-5 text-sm text-on-surface-variant">Bạn không có quyền xem mục này.</p> :
        <Table caption="Lịch sử lời mời cung cấp" columns={columns} dataSource={rows} rowKey={(i) => i.id} loading={invitations.isPending}
          error={invitations.isError ? 'Chưa tải được lời mời.' : undefined} onRetry={() => void invitations.refetch()} emptyText="Chưa có lời mời cung cấp." />}
      <div className="px-4 pb-4"><Pagination page={page} totalPages={invitations.data?.totalPages ?? 0} onPageChange={setPage} /></div>
    </div>
    {candidates.isError && <Button variant="secondary" onClick={() => void candidates.refetch()}>Tải lại liên kết sản phẩm</Button>}
    {award.isError && <Button variant="secondary" onClick={() => void award.refetch()}>Tải lại kết quả lời mời</Button>}
    {award.data && <p role="status" className="rounded-md border border-outline-variant bg-white p-5 text-sm wrap-anywhere">
      Lô hàng đã được tạo. Mã lô <strong>{award.data.batchId}</strong>.
      {canRespond && award.data.supplierCompanyId === scope.companyId &&
        <Link to="/home/supplier/batches" className="ml-2 text-link underline">Mở lô cung cấp</Link>}
    </p>}
    <ConfirmModal isOpen={!!confirm} title={confirm?.action === 'accept' ? 'Chấp nhận lời mời?' : confirm?.action === 'reject' ? 'Từ chối lời mời?' : 'Hủy lời mời?'}
      description={confirm?.action === 'accept' ? 'Xác nhận cung cấp theo đơn giá và điều kiện của đơn. Hệ thống sẽ chọn nhà cung cấp và tạo lô hàng.' : 'Xác nhận thay đổi trạng thái lời mời cung cấp này.'}
      confirmLabel="Xác nhận" cancelLabel="Quay lại" variant={confirm?.action === 'accept' ? 'primary' : 'danger'}
      isPending={busy} onConfirm={respond} onClose={() => setConfirm(null)} />
  </section>;
}

