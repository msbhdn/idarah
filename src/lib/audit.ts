import type { DbOrTx } from "@/db/index";
import { auditLogs } from "@/db/schema/pengawasan";

export interface AuditEntry {
  mosqueId: string;
  actorUserId: string | null;
  action: string;
  entityType: string;
  entityId: string;
  beforeData?: Record<string, unknown> | null;
  afterData?: Record<string, unknown> | null;
  reason?: string | null;
}

// Append-only: sengaja tidak menyediakan fungsi UPDATE maupun DELETE
export const auditService = {
  async record(txOrDb: DbOrTx, entry: AuditEntry): Promise<void> {
    await txOrDb.insert(auditLogs).values({
      mosqueId: entry.mosqueId,
      actorUserId: entry.actorUserId,
      action: entry.action,
      entityType: entry.entityType,
      entityId: entry.entityId,
      beforeData: entry.beforeData ?? null,
      afterData: entry.afterData ?? null,
      reason: entry.reason ?? null,
    });
  },
};
