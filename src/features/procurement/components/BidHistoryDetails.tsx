import { Table, type TableColumn } from '@shared/components';
import { formatCurrencyVnd, formatDateTime } from '@shared/utils/format';
import type { SupplyBidRevision } from '../types';

const columns: TableColumn<SupplyBidRevision>[] = [
  { key: 'revision', title: 'Phiên bản', render: (r) => String(r.revisionNumber).padStart(2, '0') },
  { key: 'price', title: 'Đơn giá', render: (r) => r.unitPrice == null ? 'Giá được ẩn' : formatCurrencyVnd(r.unitPrice) },
  { key: 'date', title: 'Thời điểm', render: (r) => formatDateTime(r.submittedAt) },
  { key: 'current', title: 'Hiệu lực', render: (r) => r.current ? 'Hiện tại' : 'Đã thay thế' },
];

export function BidHistoryDetails({ revisions }: { revisions: readonly SupplyBidRevision[] }) {
  return <details>
    <summary className="cursor-pointer whitespace-nowrap text-link">{revisions.length} lần báo giá</summary>
    <div className="mt-3 min-w-64">
      <Table caption="Các lần báo giá" columns={columns}
        dataSource={[...revisions].sort((a, b) => b.revisionNumber - a.revisionNumber)}
        rowKey={(r) => r.id} emptyText="Không có dữ liệu phiên bản được chia sẻ." />
    </div>
  </details>;
}
