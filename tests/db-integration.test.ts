import { describe, expect, test } from "bun:test";
import { and, eq, gt, isNull, sql } from "drizzle-orm";
import { closeDb, getDb } from "@/db/index";
import {
  congregantTags,
  funds,
  mosqueInvitations,
  mosqueMembers,
  mosques,
  transactionCategories,
  users,
} from "@/db/schema/index";
import { auditLogs } from "@/db/schema/pengawasan";
import { seedNewMosqueDefaults } from "@/db/seed";
import { auditService } from "@/lib/audit";
import { hashToken } from "@/lib/auth/credentials";

const dbConfigured = Boolean(process.env.DATABASE_URL);

describe.skipIf(!dbConfigured)("PostgreSQL integration (Fase 0)", () => {
  test("seedNewMosqueDefaults, atomic invite claim, and audit log", async () => {
    const db = getDb();
    const suffix = crypto.randomUUID().slice(0, 8);
    let mosqueIdA: string | null = null;
    let mosqueIdB: string | null = null;
    let userId: string | null = null;

    try {
      const [user] = await db
        .insert(users)
        .values({
          name: "Tester Fase 0",
          email: `tester-${suffix}@idarah.local`,
        })
        .returning();
      userId = user!.id;

      const [mosqueA] = await db
        .insert(mosques)
        .values({ slug: `test-a-${suffix}`, name: `Masjid A ${suffix}` })
        .returning();
      const [mosqueB] = await db
        .insert(mosques)
        .values({ slug: `test-b-${suffix}`, name: `Masjid B ${suffix}` })
        .returning();
      mosqueIdA = mosqueA!.id;
      mosqueIdB = mosqueB!.id;

      // Seed dua kali harus tetap idempoten
      await seedNewMosqueDefaults(db, mosqueIdA);
      await seedNewMosqueDefaults(db, mosqueIdA);

      const fundRows = await db
        .select()
        .from(funds)
        .where(eq(funds.mosqueId, mosqueIdA));
      const catRows = await db
        .select()
        .from(transactionCategories)
        .where(eq(transactionCategories.mosqueId, mosqueIdA));
      const tagRows = await db
        .select()
        .from(congregantTags)
        .where(eq(congregantTags.mosqueId, mosqueIdA));

      expect(fundRows.length).toBe(7);
      expect(fundRows.filter((f) => f.restrictionType === "UNRESTRICTED").length).toBe(2);
      expect(fundRows.filter((f) => f.restrictionType === "RESTRICTED").length).toBe(5);
      expect(catRows.length).toBe(11);
      expect(tagRows.length).toBe(7);

      // Isolasi tenant: masjid B tidak memiliki seed milik masjid A
      const mosqueBFunds = await db
        .select()
        .from(funds)
        .where(eq(funds.mosqueId, mosqueIdB));
      expect(mosqueBFunds.length).toBe(0);

      // Klaim undangan atomik: klaim pertama berhasil, klaim kedua gagal
      const rawToken = `invite-test-${suffix}-${crypto.randomUUID()}`;
      const tokenHash = await hashToken(rawToken);
      await db.insert(mosqueInvitations).values({
        mosqueId: mosqueIdA,
        tokenHash,
        role: "BENDAHARA",
        invitedBy: userId,
        expiresAt: new Date(Date.now() + 3600_000),
      });

      const firstClaim = await db
        .update(mosqueInvitations)
        .set({ usedAt: sql`NOW()`, usedBy: userId })
        .where(
          and(
            eq(mosqueInvitations.tokenHash, tokenHash),
            isNull(mosqueInvitations.usedAt),
            gt(mosqueInvitations.expiresAt, sql`NOW()`)
          )
        )
        .returning();
      const secondClaim = await db
        .update(mosqueInvitations)
        .set({ usedAt: sql`NOW()`, usedBy: userId })
        .where(
          and(
            eq(mosqueInvitations.tokenHash, tokenHash),
            isNull(mosqueInvitations.usedAt),
            gt(mosqueInvitations.expiresAt, sql`NOW()`)
          )
        )
        .returning();

      expect(firstClaim.length).toBe(1);
      expect(secondClaim.length).toBe(0);

      await db.insert(mosqueMembers).values({
        mosqueId: mosqueIdA,
        userId,
        role: "ADMIN_KETUA",
      });

      // Audit log append-only
      await auditService.record(db, {
        mosqueId: mosqueIdA,
        actorUserId: userId,
        action: "TEST_EVENT",
        entityType: "MOSQUE",
        entityId: mosqueIdA,
        afterData: { ok: true },
      });

      const logs = await db
        .select()
        .from(auditLogs)
        .where(eq(auditLogs.mosqueId, mosqueIdA));
      expect(logs.length).toBe(1);
      expect(logs[0]!.action).toBe("TEST_EVENT");
    } finally {
      if (mosqueIdA) await db.delete(mosques).where(eq(mosques.id, mosqueIdA));
      if (mosqueIdB) await db.delete(mosques).where(eq(mosques.id, mosqueIdB));
      if (userId) await db.delete(users).where(eq(users.id, userId));
      await closeDb();
    }
  });
});
