import { StatusBadge } from '@shared/components/StatusBadge';
import type { BadgeVariant } from '@shared/components/Badge';

const statuses: Record<string, { label: string; tone: BadgeVariant }> = {
  ACTIVE: { label: 'Hoạt động', tone: 'success' },
  SUSPENDED: { label: 'Tạm khóa', tone: 'danger' },
  INACTIVE: { label: 'Ngừng hoạt động', tone: 'neutral' },
  LEFT: { label: 'Đã rời công ty', tone: 'neutral' },
  PENDING: { label: 'Chờ xét duyệt', tone: 'warning' },
  APPROVED: { label: 'Đã chấp nhận', tone: 'success' },
  REJECTED: { label: 'Đã từ chối', tone: 'danger' },
  ARCHIVED: { label: 'Đã lưu trữ', tone: 'neutral' },
};

export function CompanyStatus({ status }: { status: string }) {
  const item = statuses[status];
  return <StatusBadge label={item?.label ?? status} tone={item?.tone ?? 'neutral'} />;
}
