import { describe, expect, test } from "bun:test";
import { and, eq, gt, isNull, sql } from "drizzle-orm";
import { closeDb, getDb } from "@/db/index";
import {
  boardPeriods,
  congregantTags,
  departments,
  funds,
  mosqueInvitations,
  mosqueMembers,
  mosques,
  transactionCategories,
  users,
  workProgramBudgetItems,
  workPrograms,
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

      const fundRows = await db.select().from(funds).where(eq(funds.mosqueId, mosqueIdA));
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
      const mosqueBFunds = await db.select().from(funds).where(eq(funds.mosqueId, mosqueIdB));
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

      const logs = await db.select().from(auditLogs).where(eq(auditLogs.mosqueId, mosqueIdA));
      expect(logs.length).toBe(1);
      expect(logs[0]!.action).toBe("TEST_EVENT");
    } finally {
      if (mosqueIdA) await db.delete(mosques).where(eq(mosques.id, mosqueIdA));
      if (mosqueIdB) await db.delete(mosques).where(eq(mosques.id, mosqueIdB));
      if (userId) await db.delete(users).where(eq(users.id, userId));
      await closeDb();
    }
  });

  test("Fase 1: partial unique ACTIVE board_periods, department FK, and bigint RAB cascade", async () => {
    const db = getDb();
    const suffix = crypto.randomUUID().slice(0, 8);
    let mosqueIdA: string | null = null;
    let mosqueIdB: string | null = null;
    let userId: string | null = null;

    try {
      const [user] = await db
        .insert(users)
        .values({
          name: "Tester Fase 1",
          email: `tester-f1-${suffix}@idarah.local`,
        })
        .returning();
      userId = user!.id;

      const [mosqueA] = await db
        .insert(mosques)
        .values({ slug: `f1-a-${suffix}`, name: `Masjid F1 A ${suffix}` })
        .returning();
      const [mosqueB] = await db
        .insert(mosques)
        .values({ slug: `f1-b-${suffix}`, name: `Masjid F1 B ${suffix}` })
        .returning();
      mosqueIdA = mosqueA!.id;
      mosqueIdB = mosqueB!.id;

      // Dua periode DRAFT/ARCHIVED diperbolehkan di masjid yang sama
      await db.insert(boardPeriods).values([
        {
          mosqueId: mosqueIdA,
          name: "Arsip 2020-2023",
          startDate: "2020-01-01",
          endDate: "2023-12-31",
          status: "ARCHIVED",
        },
        {
          mosqueId: mosqueIdA,
          name: "Draf 2029-2032",
          startDate: "2029-01-01",
          endDate: "2032-12-31",
          status: "DRAFT",
        },
      ]);

      const [activeA] = await db
        .insert(boardPeriods)
        .values({
          mosqueId: mosqueIdA,
          name: "Aktif 2026-2029",
          startDate: "2026-01-01",
          endDate: "2029-12-31",
          status: "ACTIVE",
        })
        .returning();

      // Periode ACTIVE kedua di masjid A wajib ditolak partial unique index
      let duplicateActiveRejected = false;
      try {
        await db.insert(boardPeriods).values({
          mosqueId: mosqueIdA,
          name: "Aktif Ganda",
          startDate: "2027-01-01",
          endDate: "2030-12-31",
          status: "ACTIVE",
        });
      } catch {
        duplicateActiveRejected = true;
      }
      expect(duplicateActiveRejected).toBe(true);

      // Masjid B tetap boleh memiliki periode ACTIVE bersamaan
      const [activeB] = await db
        .insert(boardPeriods)
        .values({
          mosqueId: mosqueIdB,
          name: "Aktif B",
          startDate: "2026-01-01",
          endDate: "2029-12-31",
          status: "ACTIVE",
        })
        .returning();
      expect(activeB!.status).toBe("ACTIVE");

      // Unik (mosque_id, name) pada departments + FK ON DELETE SET NULL di mosque_members
      const [dept] = await db
        .insert(departments)
        .values({ mosqueId: mosqueIdA, name: "Imarah", code: "IMR" })
        .returning();
      const [member] = await db
        .insert(mosqueMembers)
        .values({
          mosqueId: mosqueIdA,
          userId,
          role: "KOORDINATOR_BIDANG",
          departmentId: dept!.id,
        })
        .returning();

      // Duplikasi nama bidang pada masjid yang sama ditolak
      let dupDeptRejected = false;
      try {
        await db.insert(departments).values({ mosqueId: mosqueIdA, name: "Imarah" });
      } catch {
        dupDeptRejected = true;
      }
      expect(dupDeptRejected).toBe(true);

      // Bigint (> 2^31) pada RAB Program Kerja & cascade delete
      const largeBudget = 3_500_000_000;
      const [program] = await db
        .insert(workPrograms)
        .values({
          mosqueId: mosqueIdA,
          boardPeriodId: activeA!.id,
          departmentId: dept!.id,
          title: "Renovasi Kubah Utama",
          budgetAmount: largeBudget,
          createdBy: userId,
        })
        .returning();
      expect(program!.budgetAmount).toBe(largeBudget);

      await db.insert(workProgramBudgetItems).values({
        mosqueId: mosqueIdA,
        workProgramId: program!.id,
        label: "Struktur baja kubah",
        quantity: 1,
        unit: "paket",
        unitPrice: largeBudget,
        totalPrice: largeBudget,
      });

      // Hapus program kerja -> item RAB ikut terhapus cascade
      await db.delete(workPrograms).where(eq(workPrograms.id, program!.id));
      const remainingItems = await db
        .select()
        .from(workProgramBudgetItems)
        .where(eq(workProgramBudgetItems.workProgramId, program!.id));
      expect(remainingItems.length).toBe(0);

      // Hapus bidang -> mosque_members.department_id otomatis menjadi NULL
      await db.delete(departments).where(eq(departments.id, dept!.id));
      const [updatedMember] = await db
        .select({ departmentId: mosqueMembers.departmentId })
        .from(mosqueMembers)
        .where(eq(mosqueMembers.id, member!.id));
      expect(updatedMember!.departmentId).toBeNull();
    } finally {
      if (mosqueIdA) await db.delete(mosques).where(eq(mosques.id, mosqueIdA));
      if (mosqueIdB) await db.delete(mosques).where(eq(mosques.id, mosqueIdB));
      if (userId) await db.delete(users).where(eq(users.id, userId));
      await closeDb();
    }
  });
});
