import { Table, type TableColumn } from '@shared/components';
import { formatDateTime } from '@shared/utils/format';
import type { TripAssignment } from '../types';

export function AssignmentHistory({ assignments }: { assignments: TripAssignment[] }) {
  const columns: TableColumn<TripAssignment>[] = [
    { key: 'vehicle', title: 'Phương tiện', render: (a) => <span className="wrap-anywhere">{a.vehicleId}</span> },
    { key: 'driver', title: 'Thành viên tài xế', render: (a) => <span className="wrap-anywhere">{a.driverMembershipId}</span> },
    { key: 'start', title: 'Phân công lúc', render: (a) => formatDateTime(a.assignedAt) },
    { key: 'end', title: 'Kết thúc', render: (a) => a.endedAt ? formatDateTime(a.endedAt) : 'Đang được phân công' },
  ];
  return <Table caption="Lịch sử phân công xe và tài xế" columns={columns} dataSource={[...assignments].sort((a, b) => b.assignedAt.localeCompare(a.assignedAt))} rowKey={(a) => a.id} emptyText="Chưa phân công xe và tài xế." />;
}
