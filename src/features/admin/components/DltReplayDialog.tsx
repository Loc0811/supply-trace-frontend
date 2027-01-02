import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { parseApiError } from '@core/api/problem';
import { getSessionVersion } from '@core/api/tokens';
import { useUiStore } from '@core/ui/ui.store';
import { Button } from '@shared/components/Button';
import { dltError, useDltReplay } from '../api/dlt.api';
import { dltTopics, type DltRecord, type DltTopic } from '../types';
import { AdminDialog } from './AdminDialog';

export function DltReplayDialog({ topic, records, onClose, onDone }: { topic: DltTopic; records: DltRecord[]; onClose: () => void; onDone: () => void }) {
  const mutation = useDltReplay();
  const [uncertain, setUncertain] = useState(false);
  const mounted = useRef(true);
  useEffect(() => { mounted.current = true; return () => { mounted.current = false; }; }, []);
  const replay = async () => {
    if (mutation.isPending || uncertain) return;
    const session = getSessionVersion();
    try {
      const result = await mutation.mutateAsync({ topic, records });
      if (!result || !mounted.current || session !== getSessionVersion()) return;
      useUiStore.getState().toastSuccess(`Đã phát lại ${result.replayedCount} bản ghi; bỏ qua ${result.skippedCount} bản ghi.`);
      onDone();
    } catch (error) {
      if (!mounted.current || session !== getSessionVersion()) return;
      const problem = parseApiError(error);
      if (problem.status === 0 || problem.status >= 500) setUncertain(true);
      useUiStore.getState().toastError(dltError(error, true));
    }
  };
  return <AdminDialog title="Xác nhận phát lại sự kiện" busy={mutation.isPending} onClose={onClose}>
    <p className="break-all text-sm leading-6">Phát lại <strong>{records.length} bản ghi</strong> từ <strong>{topic}</strong> vào <strong>{dltTopics[topic]}</strong>.</p>
    <p className="mt-3 text-sm leading-6 text-on-surface-variant">Hãy khắc phục nguyên nhân lỗi trước khi phát lại. Thao tác không xóa bản ghi DLT; các bộ xử lý có thể tiếp nhận lại sự kiện.</p>
    <ul className="my-5 max-h-48 overflow-auto rounded-md bg-surface p-4 text-sm">{records.map((record) => <li key={`${record.partition}:${record.offset}`} className="py-1">Partition {record.partition} • Offset {record.offset}</li>)}</ul>
    {uncertain && <p role="status" className="mb-5 text-sm leading-6 text-on-surface-variant">Kết quả chưa chắc chắn. Hãy đóng hộp thoại, kiểm tra <Link to="/admin/audit-logs" className="font-semibold text-link underline">nhật ký hệ thống</Link> và kết quả xử lý trước khi phát lại tiếp.</p>}
    <footer className="flex flex-wrap justify-end gap-3"><Button variant="secondary" disabled={mutation.isPending} onClick={uncertain ? onDone : onClose}>{uncertain ? 'Đóng và kiểm tra lại' : 'Quay lại'}</Button><Button loading={mutation.isPending} loadingText="Đang phát lại..." disabled={uncertain || !records.length || records.length > 20} onClick={() => void replay()}>Phát lại {records.length} bản ghi</Button></footer>
  </AdminDialog>;
}
