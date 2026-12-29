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
  rateLimits,
  transactionCategories,
  users,
  workProgramBudgetItems,
  workPrograms,
} from "@/db/schema/index";
import { auditLogs } from "@/db/schema/pengawasan";
import { seedNewMosqueDefaults } from "@/db/seed";
import { auditService } from "@/lib/audit";
import { hashToken } from "@/lib/auth/credentials";
import { createPostgresRateLimitStore, createRateLimiter } from "@/lib/rate-limit";
import { lockUserAndGetActiveMemberships } from "@/lib/tenant";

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
      expect(catRows.length).toBe(12);
      expect(tagRows.length).toBe(7);

      const mosqueBFunds = await db.select().from(funds).where(eq(funds.mosqueId, mosqueIdB));
      expect(mosqueBFunds.length).toBe(0);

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

      let dupDeptRejected = false;
      try {
        await db.insert(departments).values({ mosqueId: mosqueIdA, name: "Imarah" });
      } catch {
        dupDeptRejected = true;
      }
      expect(dupDeptRejected).toBe(true);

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

      await db.delete(workPrograms).where(eq(workPrograms.id, program!.id));
      const remainingItems = await db
        .select()
        .from(workProgramBudgetItems)
        .where(eq(workProgramBudgetItems.workProgramId, program!.id));
      expect(remainingItems.length).toBe(0);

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

  test("PostgreSQL rate_limits store enforces window, blocks overflow, and resets after expiry", async () => {
    const db = getDb();
    const prefix = `test-rl-${crypto.randomUUID().slice(0, 8)}`;
    const identifier = "203.0.113.99";
    const fullKey = `${prefix}:${identifier}`;
    const limiter = createRateLimiter({
      prefix,
      windowMs: 1000,
      maxRequests: 2,
      store: createPostgresRateLimitStore(db),
    });

    try {
      const r1 = await limiter.check(identifier, 1000);
      const r2 = await limiter.check(identifier, 1100);
      const r3 = await limiter.check(identifier, 1200);
      const r4 = await limiter.check(identifier, 2000);

      expect(r1.allowed).toBe(true);
      expect(r1.remaining).toBe(1);
      expect(r2.allowed).toBe(true);
      expect(r2.remaining).toBe(0);
      expect(r3.allowed).toBe(false);
      expect(r3.remaining).toBe(0);
      expect(r4.allowed).toBe(true);
      expect(r4.remaining).toBe(1);
    } finally {
      await db.delete(rateLimits).where(eq(rateLimits.key, fullKey));
      await closeDb();
    }
  });

  test("lockUserAndGetActiveMemberships counts only active memberships in active mosques", async () => {
    const db = getDb();
    const suffix = crypto.randomUUID().slice(0, 8);
    let userId: string | null = null;
    const mosqueIds: string[] = [];

    try {
      const [user] = await db
        .insert(users)
        .values({
          name: "Quota Tester",
          email: `quota-${suffix}@idarah.local`,
          emailVerified: true,
        })
        .returning();
      userId = user!.id;

      const [activeMosque] = await db
        .insert(mosques)
        .values({ slug: `q-act-${suffix}`, name: "Masjid Aktif", isActive: true })
        .returning();
      const [inactiveMemberMosque] = await db
        .insert(mosques)
        .values({ slug: `q-mem-${suffix}`, name: "Masjid Member Nonaktif", isActive: true })
        .returning();
      const [inactiveMosque] = await db
        .insert(mosques)
        .values({ slug: `q-off-${suffix}`, name: "Masjid Nonaktif", isActive: false })
        .returning();
      mosqueIds.push(activeMosque!.id, inactiveMemberMosque!.id, inactiveMosque!.id);

      await db.insert(mosqueMembers).values([
        { mosqueId: activeMosque!.id, userId, role: "ADMIN_KETUA", isActive: true },
        { mosqueId: inactiveMemberMosque!.id, userId, role: "BENDAHARA", isActive: false },
        { mosqueId: inactiveMosque!.id, userId, role: "ADMIN_KETUA", isActive: true },
      ]);

      const locked = await db.transaction(async (tx) =>
        lockUserAndGetActiveMemberships(tx, userId!)
      );
      expect(locked.user?.id).toBe(userId);
      expect(locked.user?.emailVerified).toBe(true);
      expect(locked.activeMemberships.length).toBe(1);
      expect(locked.activeMemberships[0]?.mosqueId).toBe(activeMosque!.id);
    } finally {
      for (const id of mosqueIds) {
        await db.delete(mosques).where(eq(mosques.id, id));
      }
      if (userId) await db.delete(users).where(eq(users.id, userId));
      await closeDb();
    }
  });
});
