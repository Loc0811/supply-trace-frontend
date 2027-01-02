import { useEffect, useState, type ReactNode } from 'react';
import { Plus } from 'lucide-react';
import { parseApiError } from '@core/api/problem';
import { useAuthStore } from '@core/auth/auth.store';
import { useUiStore } from '@core/ui/ui.store';
import { Button, LoadingSpinner, Pagination } from '@shared/components';
import { useActivityTypes } from '../api/activityTypes.api';
import { useJournals, useJournalTemplates } from '../api/journals.api';
import { journalStatuses, type CycleView, type JournalView } from '../types';
import { DynamicJournalForm } from './DynamicJournalForm';
import { JournalReviewPanel } from './JournalReviewPanel';

interface Props {
  companyId: string;
  cycle: CycleView;
  locationName: string;
  renderHeader: (action: ReactNode) => ReactNode;
}

const shortDate = new Intl.DateTimeFormat('vi-VN', { day: '2-digit', month: '2-digit' });

export function JournalList({ companyId, cycle, locationName, renderHeader }: Props) {
  const canSubmitJournal = useAuthStore((state) => state.hasCompanyPermission('COMPANY:journal.submit'));
  const [page, setPage] = useState(0);
  const [selectedId, setSelectedId] = useState<string>();
  const [form, setForm] = useState<'new' | JournalView | null>(null);
  const journals = useJournals(companyId, cycle.id, page);
  const types = useActivityTypes(companyId);
  const items = journals.data?.content ?? [];
  const revisions = items.flatMap(({ latestRevision, publishedRevision }) =>
    publishedRevision ? [latestRevision, publishedRevision] : [latestRevision]);
  const templates = useJournalTemplates(companyId, types.data ?? [], revisions);
  const selected = items.find((item) => item.id === selectedId) ?? items[0];
  const error = journals.error ?? types.error ?? templates.error;
  const forbidden = !!error && parseApiError(error).status === 403;
  const active = cycle.status === 'ACTIVE';

  useEffect(() => {
    document.getElementById('main-content')?.scrollTo({ top: 0 });
  }, [form]);

  useEffect(() => {
    if (error) useUiStore.getState().toastError(forbidden ? 'Bạn không có quyền xem dữ liệu này.'
      : journals.error ? 'Không tải được nhật ký sản xuất.' : 'Không tải được mẫu hoạt động.');
  }, [error, forbidden, journals.error]);

  if (form && active) {
    const journal = form === 'new' ? undefined : form;
    return <DynamicJournalForm companyId={companyId} cycle={cycle} locationName={locationName} activities={types.data ?? []}
      journal={journal} initialTypeId={journal && templates.data?.get(journal.latestRevision.activityTypeVersionId)?.activity.id}
      onClose={() => setForm(null)} onSaved={(saved) => {
        if (!journal) setPage(0);
        setSelectedId(saved.id);
        setForm(null);
      }} />;
  }

  return <>
    {renderHeader(canSubmitJournal ? <Button className="min-h-11 w-full sm:w-60" disabled={!types.data} onClick={() => setForm('new')}>
      <Plus size={16} aria-hidden="true" />Ghi nhật ký
    </Button> : null)}
    {error && <div className="mb-4 text-sm text-on-surface-variant">
      {forbidden ? 'Bạn không có quyền xem mục này.' : <Button variant="secondary" onClick={() => {
        if (journals.error) void journals.refetch();
        if (types.error) void types.refetch();
        if (templates.error) void templates.refetch();
      }}>Thử lại</Button>}
    </div>}
    {journals.isPending ? <LoadingSpinner label="Đang tải nhật ký..." /> : journals.data &&
      (selected ? <div className="grid gap-6 md:grid-cols-[minmax(0,420fr)_minmax(0,672fr)] lg:min-h-[min(630px,calc(100dvh-300px))]">
        <section className="min-w-0 rounded-md border border-outline-variant bg-white p-4">
          <h2 className="mx-2 mt-1 mb-6 text-[19px] font-bold">Hoạt động trong chu kỳ</h2>
          <ol>
            {items.map((item) => {
              const revision = item.latestRevision;
              const template = templates.data?.get(revision.activityTypeVersionId);
              const summary = (template?.version.fieldSchema.fields.map((field) => revision.data[field.key]) ?? Object.values(revision.data))
                .find((value) => typeof value === 'number' || (typeof value === 'string' && value !== ''));
              return <li key={item.id} className="relative before:pointer-events-none before:absolute before:inset-y-0 before:left-[21px] before:w-0.5 before:bg-outline-variant first:before:top-1/2 last:before:bottom-1/2">
                <button type="button" aria-pressed={item.id === selected.id} onClick={() => {
                  setSelectedId(item.id);
                  if (window.matchMedia('(max-width: 767px)').matches) {
                    requestAnimationFrame(() => document.getElementById('journal-detail')?.scrollIntoView());
                  }
                }}
                  className="flex min-h-[86px] w-full items-center gap-4 rounded-md p-4 text-left hover:bg-surface aria-pressed:bg-primary-container/35">
                  <span aria-hidden="true" className={`relative size-3 shrink-0 rounded-full ${selected.id === item.id ? 'bg-primary ring-4 ring-primary-container' : 'bg-outline-strong'}`} />
                  <span className="min-w-0">
                    <strong className="block text-[15px] wrap-anywhere">{shortDate.format(new Date(revision.occurredAt))} • {template?.activity.name ?? 'Hoạt động'}</strong>
                    <span className="mt-2 flex gap-1 text-[13px] text-on-surface-variant">
                      {summary != null && <span className="truncate">{summary} •</span>}
                      <span className="shrink-0">{journalStatuses[revision.status]}</span>
                    </span>
                  </span>
                </button>
              </li>;
            })}
          </ol>
          <div className="[&>div]:flex-wrap">
            <Pagination page={page} totalPages={journals.data.totalPages} onPageChange={(next) => { setPage(next); setSelectedId(undefined); }} />
          </div>
        </section>
        {templates.isLoading ? <LoadingSpinner label="Đang tải mẫu..." /> :
          <JournalReviewPanel key={selected.latestRevision.id} companyId={companyId} journal={selected} active={active}
            activities={types.data ?? []} templates={templates.data} onRevise={() => setForm(selected)} />}
      </div> : <p role="status" className="rounded-md border border-outline-variant bg-white p-10 text-center text-sm text-on-surface-variant">
        Chưa có nhật ký sản xuất trong chu kỳ này.
      </p>)}
  </>;
}
