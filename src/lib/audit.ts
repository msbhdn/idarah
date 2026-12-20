import type { DbOrTx } from "@/db/index";
import { auditLogs } from "@/db/schema/pengawasan";

/** Data entri yang dicatat ke tabel audit log. */
export interface AuditEntry {
  /** ID masjid pemilik aktivitas. */
  mosqueId: string;
  /** ID pengguna pelaku aktivitas, atau `null` untuk aksi sistem. */
  actorUserId: string | null;
  /** Kode aksi yang dilakukan (mis. `MEMBER_CREATED`). */
  action: string;
  /** Jenis entitas terdampak. */
  entityType: string;
  /** ID entitas terdampak. */
  entityId: string;
  /** Snapshot data sebelum perubahan, bila ada. */
  beforeData?: Record<string, unknown> | null;
  /** Snapshot data sesudah perubahan, bila ada. */
  afterData?: Record<string, unknown> | null;
  /** Alasan tertulis untuk perubahan sensitif. */
  reason?: string | null;
}

/**
 * Layanan pencatatan audit log yang bersifat append-only.
 * Sengaja tidak menyediakan fungsi UPDATE maupun DELETE agar jejak audit tidak dapat diubah.
 */
export const auditService = {
  /**
   * Menyimpan satu entri baru ke tabel `audit_logs`.
   * @param txOrDb Koneksi database atau transaksi Drizzle aktif.
   * @param entry Payload entri audit yang akan dicatat.
   */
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
