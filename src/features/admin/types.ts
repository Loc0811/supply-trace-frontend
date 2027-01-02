export interface AdminCompany {
  id: string; name: string; taxCode: string | null; ownerUserId: string;
  ownerEmail: string; ownerFullName: string; status: 'ACTIVE' | 'SUSPENDED' | 'ARCHIVED'; createdAt: string;
}
export interface AdminUser {
  id: string; email: string; fullName: string; status: 'ACTIVE' | 'SUSPENDED' | 'DISABLED';
  emailVerifiedAt: string | null; companyId: string | null; companyName: string | null; systemRoles: string[]; createdAt: string;
}
export interface SystemUnit { id: string; code: string; name: string; allowsFraction: boolean; active: boolean }
export type UnitInput = Omit<SystemUnit, 'id' | 'active'> & { active?: boolean };
export interface AuditLog {
  id: string; actorUserId: string | null; companyId: string | null; workspaceId: string | null;
  action: string; entityType: string; entityId: string | null; details: unknown; correlationId: string | null; occurredAt: string;
  actorName?: string | null; actorEmail?: string | null; companyName?: string | null;
  workspaceName?: string | null; entityLabel?: string | null; detailLabels?: Record<string, string>;
}
export interface AuditFilter {
  companyId?: string; workspaceId?: string; actorUserId?: string; action?: string;
  entityType?: string; entityId?: string; from?: string; to?: string; q?: string;
}

export const dltTopics = {
  'domain.events.dlt': 'domain.events',
  'gps.telemetry.dlt': 'gps.telemetry',
  'ai.extraction.dlt': 'ai.extraction',
} as const;
export type DltTopic = keyof typeof dltTopics;
export interface DltRecord {
  topic: string; partition: number; offset: number; key: string | null;
  timestamp: number; headers: Record<string, string[]>; payloadPreview: string;
}
export interface DltReplayResult { topic: string; targetTopic: string; replayedCount: number; skippedCount: number }
