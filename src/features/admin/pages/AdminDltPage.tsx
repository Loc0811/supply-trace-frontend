import { useEffect, useState } from 'react';
import { parseApiError } from '@core/api/problem';
import { useUiStore } from '@core/ui/ui.store';
import { Button } from '@shared/components/Button';
import { PageHeader } from '@shared/components/PageHeader';
import { Select } from '@shared/components/Select';
import { Table } from '@shared/components/Table';
import { formatDateTime } from '@shared/utils/format';
import { canReplayRecord, dltError, dltErrorCode, dltRecordKey, useDltRecords } from '../api/dlt.api';
import { AdminDialog } from '../components/AdminDialog';
import { DltReplayDialog } from '../components/DltReplayDialog';
import { dltTopics, type DltRecord, type DltTopic } from '../types';

function recordTime(timestamp: number) {
  const date = new Date(timestamp);
  return timestamp >= 0 && Number.isFinite(date.getTime()) ? formatDateTime(date.toISOString()) : 'Chưa ghi nhận';
}

export function AdminDltPage() {
  const [topic, setTopic] = useState<DltTopic>('domain.events.dlt');
  const [limit, setLimit] = useState(20);
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [detail, setDetail] = useState<DltRecord | null>(null);
  const [replayOpen, setReplayOpen] = useState(false);
  const query = useDltRecords(topic, limit);
  const items = query.data ?? [];
  const chosen = items.filter((item) => selected.has(dltRecordKey(item)) && canReplayRecord(item) && item.topic === topic);
  useEffect(() => { if (query.isError) useUiStore.getState().toastError(dltError(query.error)); }, [query.isError, query.error]);
  useEffect(() => {
    if (!query.data) return;
    const available = new Set(query.data.filter(canReplayRecord).map(dltRecordKey));
    setSelected((previous) => new Set([...previous].filter((key) => available.has(key))));
  }, [query.data]);
  const reload = () => { setSelected(new Set()); void query.refetch(); };
  return <div>
    <PageHeader title="Xử lý sự kiện lỗi" description="Kiểm tra bản ghi DLT và phát lại có kiểm soát sau khi xử lý nguyên nhân lỗi." />
    <section aria-label="Bộ lọc sự kiện lỗi" className="mb-6 flex flex-wrap items-end gap-4 rounded-md border border-outline-variant bg-surface-container-low p-4 sm:p-6">
      <div className="w-full sm:w-72"><Select label="Topic lỗi" value={topic} disabled={replayOpen} options={Object.keys(dltTopics).map((value) => ({ value, label: value }))} onChange={(event) => { setTopic(event.target.value as DltTopic); setSelected(new Set()); setDetail(null); }} /></div>
      <div className="w-full sm:w-40"><Select label="Số bản ghi" value={limit} disabled={replayOpen} options={[10, 20, 50].map((value) => ({ value, label: String(value) }))} onChange={(event) => { setLimit(Number(event.target.value)); setSelected(new Set()); }} /></div>
      <Button variant="secondary" disabled={query.isFetching || replayOpen} onClick={reload}>Tải lại</Button>
    </section>
    <div className="mb-4 flex flex-wrap items-center justify-between gap-3"><p className="text-sm text-on-surface-variant">Đã chọn {chosen.length}/20 • Đích: {dltTopics[topic]}</p><div className="flex flex-wrap gap-3"><Button variant="secondary" disabled={query.isFetching || query.isError} onClick={() => setSelected(new Set(items.filter((item) => canReplayRecord(item) && item.topic === topic).slice(0, 20).map(dltRecordKey)))}>Chọn tối đa 20 bản ghi</Button><Button disabled={!chosen.length || query.isFetching || query.isError} onClick={() => setReplayOpen(true)}>Phát lại đã chọn ({chosen.length})</Button></div></div>
    {query.isError ? <div className="flex flex-wrap items-center gap-3 py-5"><p role="status" className="text-sm text-on-surface-variant">{parseApiError(query.error).status === 403 ? 'Bạn không có quyền xem mục này.' : 'Chưa tải được sự kiện lỗi.'}</p>{parseApiError(query.error).status !== 403 && <Button variant="secondary" onClick={reload}>Thử lại</Button>}</div>
      : <Table caption="Bản ghi sự kiện lỗi" dataSource={items} rowKey={dltRecordKey} loading={query.isPending} emptyText="Chưa có bản ghi lỗi trong topic này." columns={[
        { key: 'select', title: 'Chọn', render: (item) => <input type="checkbox" aria-label={`Chọn bản ghi ${dltRecordKey(item)}`} checked={selected.has(dltRecordKey(item))} disabled={!canReplayRecord(item) || item.topic !== topic || (!selected.has(dltRecordKey(item)) && chosen.length >= 20)} title={!canReplayRecord(item) ? 'Vị trí bản ghi không thể biểu diễn chính xác để phát lại.' : undefined} className="size-4 accent-primary" onChange={(event) => setSelected((previous) => { const next = new Set(previous); if (event.target.checked) next.add(dltRecordKey(item)); else next.delete(dltRecordKey(item)); return next; })} /> },
        { key: 'partition', title: 'Partition', render: (item) => item.partition },
        { key: 'offset', title: 'Offset', render: (item) => item.offset },
        { key: 'key', title: 'Key', className: 'max-w-64 break-all', render: (item) => item.key || '—' },
        { key: 'time', title: 'Thời điểm', className: 'min-w-36', render: (item) => recordTime(item.timestamp) },
        { key: 'error', title: 'Mã lỗi', className: 'max-w-48 break-words', render: dltErrorCode },
        { key: 'preview', title: 'Nội dung', render: (item) => <Button variant="secondary" onClick={() => setDetail(item)}>Xem bản ghi</Button> },
      ]} />}
    {detail && <AdminDialog title="Chi tiết bản ghi lỗi" onClose={() => setDetail(null)}><p className="mb-5 break-all text-sm">{topic} • Partition {detail.partition} • Offset {detail.offset}</p><h3 className="mb-2 font-semibold">Headers</h3><pre className="mb-5 max-h-60 overflow-auto whitespace-pre-wrap break-all rounded-md bg-surface p-4 text-xs">{JSON.stringify(detail.headers, null, 2)}</pre><h3 className="mb-2 font-semibold">Nội dung xem trước</h3><pre className="max-h-80 overflow-auto whitespace-pre-wrap break-all rounded-md bg-surface p-4 text-xs">{detail.payloadPreview || 'Không có nội dung xem trước.'}</pre></AdminDialog>}
    {replayOpen && <DltReplayDialog topic={topic} records={chosen} onClose={() => setReplayOpen(false)} onDone={() => { setReplayOpen(false); reload(); }} />}
  </div>;
}
