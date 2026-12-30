import { Badge, type BadgeVariant } from './Badge';

export function StatusBadge({ label, tone = 'neutral' }: { label: string; tone?: BadgeVariant }) {
  return <Badge variant={tone}>{label}</Badge>;
}
