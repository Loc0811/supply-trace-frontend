import type { ActorContext } from '@core/auth/auth.types';
import type { NotificationView } from '../types';

const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
export const needsNotificationWorkspace = (item: NotificationView) =>
  item.targetType === 'SUPPLY_ORDER' || item.targetType === 'GOODS_RECEIPT';

/** Only build known application routes, never follow URLs or paths from a notification. */
export function notificationDestination(item: NotificationView, actor: ActorContext, workspaceId?: string): string | null {
  const id = item.targetId;
  if (!id || !uuid.test(id) || !actor.company) return null;
  const target = encodeURIComponent(id);
  switch (item.targetType) {
    case 'COMPANY': return id === actor.company.companyId ? '/home/company' : null;
    case 'EXTRACTION_JOB': return '/home/certifications';
    case 'TRIP': return actor.bundles.length ? `/home/transport/trips?trip=${target}` : null;
    case 'WORKSPACE': return actor.workspaces.some((w) => w.id === id) ? `/workspaces/${target}/overview` : null;
    case 'SUPPLY_ORDER':
    case 'GOODS_RECEIPT': {
      if (!workspaceId || !uuid.test(workspaceId) || !actor.workspaces.some((w) => w.id === workspaceId)) return null;
      return item.targetType === 'SUPPLY_ORDER'
        ? `/workspaces/${encodeURIComponent(workspaceId)}/orders?order=${target}`
        : `/workspaces/${encodeURIComponent(workspaceId)}/receiving?tab=receipts`;
    }
    default: return null;
  }
}
