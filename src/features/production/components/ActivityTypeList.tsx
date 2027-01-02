import { parseApiError } from '@core/api/problem';
import { getSessionVersion } from '@core/api/tokens';
import { useAuthStore } from '@core/auth/auth.store';
import { useUiStore } from '@core/ui/ui.store';
import { useCompanyQuery } from '@features/company';
import { Button, ConfirmModal, IconButton, Input, LoadingSpinner } from '@shared/components';
import { normalizeSearchText } from '@shared/utils/search';
import { History, Plus, Power } from 'lucide-react';
import { useEffect, useState, type FormEvent } from 'react';
import { useActivityTypes, useActivityVersion, useCreateActivityVersion, useSaveActivityType } from '../api/activityTypes.api';
import type { ActivityField } from '../types';
import { ActivitySchemaEditor, ActivityVersionHistory } from './ActivitySchemaEditor';

export function ActivityTypeList({ companyId }: { companyId: string }) {
  const canManage = useAuthStore((state) => state.hasCompanyPermission('COMPANY:cycle.manage'));
  const companyName = useCompanyQuery(companyId).data?.name ?? 'Công ty của bạn';
  const types = useActivityTypes(companyId);
  const [search, setSearch] = useState('');
  const [selectedId, setSelectedId] = useState<string>();
  const [code, setCode] = useState('');
  const [name, setName] = useState<string>();
  const [draft, setDraft] = useState<ActivityField[]>();
  const [errors, setErrors] = useState<{ code?: string; name?: string }>({});
  const [switchTo, setSwitchTo] = useState<string>();
  const [history, setHistory] = useState(false);
  const [confirmStatus, setConfirmStatus] = useState(false);

  const items = types.data ?? [];
  const selected = selectedId ? items.find((item) => item.id === selectedId) : items[0];
  const versions = useActivityVersion(companyId, selected?.id ?? '');
  const latest = versions.data?.content[0];
  const saveType = useSaveActivityType(companyId);
  const saveVersion = useCreateActivityVersion(companyId);
  const busy = saveType.isPending || saveVersion.isPending;
  const active = selected?.status === 'ACTIVE';
  const publish = active && !!versions.data && (!!draft || !latest);
  const currentName = name ?? selected?.name ?? '';
  const renamed = currentName.trim() !== (selected?.name ?? '');
  const dirty = renamed || !!code || !!draft;
  const searchText = normalizeSearchText(search);
  const filtered = items.filter((item) => normalizeSearchText(`${item.name} ${item.code}`).includes(searchText));
  const error = types.error ?? versions.error;
  const forbidden = !!error && parseApiError(error).status === 403;

  // Keep the draft on the same type if a refetch changes the order of the list.
  useEffect(() => {
    if (!selectedId && selected) setSelectedId(selected.id);
  }, [selectedId, selected]);

  useEffect(() => {
    if (error) useUiStore.getState().toastError(forbidden ? 'Bạn không có quyền xem mẫu hoạt động.' : 'Không tải được mẫu hoạt động.');
  }, [error, forbidden]);

  function select(id?: string) {
    setSelectedId(id);
    setCode('');
    setName(undefined);
    setDraft(undefined);
    setErrors({});
    setSwitchTo(undefined);
  }

  async function save(event: FormEvent) {
    event.preventDefault();
    if (busy || (selected && !versions.data)) return;
    const trimmed = currentName.trim();
    const invalid = {
      code: !selected && !code.trim() ? 'Vui lòng nhập mã hoạt động.' : undefined,
      name: !trimmed ? 'Vui lòng nhập tên hoạt động.' : undefined,
    };
    setErrors(invalid);
    if (invalid.name || invalid.code) return;
    const session = getSessionVersion();
    const ui = useUiStore.getState();
    let nameSaved = false;
    try {
      if (!selected) {
        const created = await saveType.mutateAsync({ payload: { code: code.trim(), name: trimmed } });
        if (session !== getSessionVersion()) return;
        setSearch('');
        select(created.id);
        ui.toastSuccess('Đã tạo loại hoạt động.');
        return;
      }
      if (renamed) {
        await saveType.mutateAsync({ id: selected.id, payload: { name: trimmed } });
        if (session !== getSessionVersion()) return;
        nameSaved = true;
        setName(undefined);
      }
      if (publish) {
        const saved = await saveVersion.mutateAsync({ typeId: selected.id, fieldSchema: { fields: draft ?? [] } });
        if (session !== getSessionVersion()) return;
        setDraft(undefined);
        ui.toastSuccess(`Đã lưu phiên bản ${saved.versionNumber}.`);
      } else if (renamed) ui.toastSuccess('Đã đổi tên loại hoạt động.');
    } catch (err) {
      if (session !== getSessionVersion()) return;
      const { status, fieldErrors } = parseApiError(err);
      if (status === 400 && (fieldErrors.code || fieldErrors.name)) {
        setErrors({
          code: fieldErrors.code ? 'Mã hoạt động không hợp lệ.' : undefined,
          name: fieldErrors.name ? 'Vui lòng kiểm tra tên hoạt động.' : undefined,
        });
      } else {
        ui.toastError(status === 403 ? 'Bạn không có quyền quản lý mẫu hoạt động.'
          : status === 409 && !selected ? 'Mã hoạt động đã được sử dụng.'
          : status === 422 ? 'Không thể lưu phiên bản. Vui lòng kiểm tra trạng thái và các trường trong mẫu.'
          : 'Không lưu được mẫu hoạt động. Vui lòng thử lại.',
          nameSaved ? 'Tên hoạt động đã được lưu. Các trường vẫn là bản nháp.' : undefined);
      }
    }
  }

  async function toggleStatus() {
    if (!selected || busy) return;
    const session = getSessionVersion();
    try {
      await saveType.mutateAsync({ id: selected.id, payload: { status: active ? 'INACTIVE' : 'ACTIVE' } });
      if (session === getSessionVersion()) useUiStore.getState().toastSuccess(active ? 'Đã ngừng sử dụng mẫu.' : 'Đã kích hoạt lại mẫu.');
    } catch (err) {
      if (session === getSessionVersion()) useUiStore.getState().toastError(parseApiError(err).status === 403
        ? 'Bạn không có quyền quản lý mẫu hoạt động.' : 'Không thể đổi trạng thái mẫu hoạt động.');
    } finally {
      setConfirmStatus(false);
    }
  }

  const statusAction = active ? 'Ngừng sử dụng' : 'Kích hoạt lại';
  return <>
    <header className="mb-8 flex flex-wrap items-center justify-between gap-4">
      <div className="min-w-0">
        <h1 className="text-3xl font-bold">Mẫu hoạt động</h1>
        <p className="mt-3 text-[15px] wrap-anywhere text-on-surface-variant">{companyName} / Biểu mẫu dùng khi ghi nhật ký sản xuất.</p>
      </div>
      {canManage && <Button className="min-h-11 w-full sm:w-[245px]" disabled={busy || !types.data || selectedId === 'new'}
        onClick={() => dirty ? setSwitchTo('new') : select('new')}>
        <Plus size={16} aria-hidden="true" />Tạo loại hoạt động
      </Button>}
    </header>
    {types.isPending ? <LoadingSpinner /> : types.isError && !types.data ? <div className="text-sm text-on-surface-variant">
      {forbidden ? 'Bạn không có quyền xem mục này.' : <Button variant="secondary" onClick={() => void types.refetch()}>Thử lại</Button>}
    </div> : <div className="grid gap-6 md:grid-cols-[minmax(225px,373fr)_minmax(0,719fr)] lg:min-h-[min(706px,calc(100dvh-240px))]">
      <section className="min-w-0 rounded-md border border-outline-variant bg-white p-4 sm:p-6">
        <h2 className="mb-6 text-[19px] font-bold">Loại hoạt động</h2>
        <Input type="search" label="Tìm biểu mẫu" placeholder="Tên hoặc mã hoạt động" value={search} onChange={(e) => setSearch(e.target.value)} />
        <div className="custom-scrollbar mt-6 -mx-2 grid max-h-48 gap-3 overflow-y-auto md:mt-8 md:max-h-[490px]">
          {filtered.map((item) => <button key={item.id} type="button" aria-pressed={selected?.id === item.id} disabled={busy}
            onClick={() => { if (item.id !== selected?.id) dirty ? setSwitchTo(item.id) : select(item.id); }}
            className="rounded-md px-5 py-2 text-left wrap-anywhere hover:bg-surface focus-visible:outline-offset-[-2px] aria-pressed:bg-primary-container">
            <span className="block font-bold">{item.name}</span>
            <span className="mt-1 block text-xs text-on-surface-variant">{item.code}{item.status === 'INACTIVE' && ' • Ngừng sử dụng'}</span>
          </button>)}
          {!filtered.length && <p role="status" className="px-2 text-sm text-on-surface-variant">
            {items.length ? 'Không tìm thấy biểu mẫu phù hợp.' : 'Chưa có loại hoạt động.'}
          </p>}
        </div>
      </section>
      <section className="min-w-0 rounded-md border border-outline-variant bg-white py-5">
        {!selected && selectedId !== 'new' ? <p className="p-6 text-center text-sm text-on-surface-variant">Tạo loại hoạt động để bắt đầu thiết lập biểu mẫu.</p>
          : <>
            <form id="activity-type" onSubmit={save} noValidate>
              <div className="flex flex-wrap items-center gap-3 px-4 sm:px-6">
                <h2 className="mr-auto min-w-0 text-[19px] font-bold wrap-anywhere">{selected?.name ?? 'Tạo loại hoạt động'}</h2>
                {selected && <>
                  <span className="rounded-md bg-primary-container px-3 py-1 text-[13px] font-semibold text-link">
                    {!active ? 'Ngừng sử dụng' : latest ? `Phiên bản ${String(latest.versionNumber).padStart(2, '0')}` : versions.isSuccess ? 'Chưa có phiên bản' : '…'}
                  </span>
                  <IconButton label="Xem lịch sử phiên bản" disabled={!latest || busy} onClick={() => setHistory(true)}><History aria-hidden="true" /></IconButton>
                  {canManage && <IconButton label={statusAction} variant={active ? 'danger' : 'primary'} disabled={busy || dirty}
                    onClick={() => setConfirmStatus(true)}><Power aria-hidden="true" /></IconButton>}
                </>}
              </div>
              <div className="mt-6 grid gap-4 px-4 sm:px-6 sm:grid-cols-[1fr_2fr]">
                <Input label="Mã hoạt động" maxLength={80} required={!selected} value={selected?.code ?? code}
                  disabled={busy || !!selected} className="disabled:bg-surface-container-high"
                  onChange={(e) => setCode(e.target.value)} error={errors.code} />
                <Input label="Tên hoạt động" maxLength={150} required={!selected} value={currentName} disabled={busy || !canManage}
                  onChange={(e) => setName(e.target.value)} error={errors.name} />
              </div>
              {!selected && canManage && <div className="mt-8 flex flex-wrap justify-end gap-3 px-4 sm:px-6">
                <Button variant="secondary" disabled={busy} onClick={() => select()}>Hủy</Button>
                <Button type="submit" loading={busy}>Tạo và thiết lập mẫu</Button>
              </div>}
            </form>
            {selected && (versions.isPending ? <LoadingSpinner /> : versions.isError && !versions.data ? <div className="p-6 text-sm text-on-surface-variant">
              {forbidden ? 'Bạn không có quyền xem mục này.' : <Button variant="secondary" onClick={() => void versions.refetch()}>Thử lại</Button>}
            </div> : <ActivitySchemaEditor key={selected.id} activity={selected}
              fields={draft ?? latest?.fieldSchema.fields ?? []} onChange={setDraft}
              saveVersion={publish} renamed={renamed} busy={busy} readOnly={!canManage} />)}
          </>}
      </section>
    </div>}
    {history && selected && latest && <ActivityVersionHistory key={selected.id} companyId={companyId} typeId={selected.id}
      latestVersionNumber={latest.versionNumber} close={() => setHistory(false)} />}
    <ConfirmModal isOpen={!!switchTo} title="Bỏ thay đổi chưa lưu?" description="Các thay đổi trong biểu mẫu này sẽ bị mất."
      confirmLabel="Bỏ thay đổi" onClose={() => setSwitchTo(undefined)} onConfirm={() => switchTo && select(switchTo)} />
    <ConfirmModal isOpen={confirmStatus} title={`${statusAction} mẫu hoạt động?`} description={active
      ? 'Bạn sẽ không thể dùng mẫu này cho nhật ký mới. Nhật ký cũ vẫn được giữ nguyên.' : 'Bạn có thể tiếp tục cập nhật và sử dụng mẫu này.'}
      variant={active ? 'danger' : 'primary'} isPending={saveType.isPending} confirmLabel={statusAction}
      onClose={() => setConfirmStatus(false)} onConfirm={() => void toggleStatus()} />
  </>;
}
