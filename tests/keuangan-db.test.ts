import { describe, expect, test } from "bun:test";
import { and, eq, sql } from "drizzle-orm";
import { closeDb, getDb } from "@/db/index";
import {
  financialAccounts,
  financialPeriodLocks,
  financialTransactions,
  financialTxSequences,
  funds,
  mosques,
  transactionCategories,
  users,
} from "@/db/schema/index";
import { OPENING_BALANCE_CATEGORY_NAME } from "@/db/seed";
import {
  computeAccountBalances,
  computeFundBalances,
  formatTxNumber,
} from "@/modules/keuangan/rules";

const dbConfigured = Boolean(process.env.DATABASE_URL);

describe.skipIf(!dbConfigured)("PostgreSQL integration (Fase 2A Keuangan)", () => {
  test("sequences concurrency, balance parity, constraints, period locks, and tenant isolation", async () => {
    const db = getDb();
    const suffix = crypto.randomUUID().slice(0, 8);
    let mosqueIdA: string | null = null;
    let mosqueIdB: string | null = null;
    let userId: string | null = null;

    try {
      const [user] = await db
        .insert(users)
        .values({
          name: "Tester Keuangan",
          email: `tester-keu-${suffix}@idarah.local`,
        })
        .returning();
      userId = user!.id;

      const [mosqueA] = await db
        .insert(mosques)
        .values({ slug: `keu-a-${suffix}`, name: `Masjid Keu A ${suffix}` })
        .returning();
      const [mosqueB] = await db
        .insert(mosques)
        .values({ slug: `keu-b-${suffix}`, name: `Masjid Keu B ${suffix}` })
        .returning();
      mosqueIdA = mosqueA!.id;
      mosqueIdB = mosqueB!.id;

      const seqResults = await Promise.all(
        Array.from({ length: 10 }, () =>
          db
            .insert(financialTxSequences)
            .values({ mosqueId: mosqueIdA!, year: 2026, lastSeq: 1 })
            .onConflictDoUpdate({
              target: [financialTxSequences.mosqueId, financialTxSequences.year],
              set: { lastSeq: sql`${financialTxSequences.lastSeq} + 1` },
            })
            .returning({ lastSeq: financialTxSequences.lastSeq })
        )
      );
      const numbers = seqResults.map((rows) => formatTxNumber(2026, rows[0]!.lastSeq));
      expect(new Set(numbers).size).toBe(10);
      expect(numbers.sort()).toEqual(
        Array.from({ length: 10 }, (_, i) => formatTxNumber(2026, i + 1))
      );

      const [openingCat] = await db
        .insert(transactionCategories)
        .values({
          mosqueId: mosqueIdA,
          type: "INCOME",
          name: OPENING_BALANCE_CATEGORY_NAME,
          isDefault: true,
          isActive: true,
        })
        .returning();

      const [expenseCat] = await db
        .insert(transactionCategories)
        .values({
          mosqueId: mosqueIdA,
          type: "EXPENSE",
          name: "Operasional Uji",
          isDefault: false,
          isActive: true,
        })
        .returning();

      const [cashAccount, bankAccount] = await db
        .insert(financialAccounts)
        .values([
          { mosqueId: mosqueIdA, name: "Kas Tunai", accountType: "CASH" },
          { mosqueId: mosqueIdA, name: "BSI Utama", accountType: "BANK" },
        ])
        .returning();

      const [opsFund, zakatFund] = await db
        .insert(funds)
        .values([
          { mosqueId: mosqueIdA, name: "Kas Operasional", restrictionType: "UNRESTRICTED" },
          { mosqueId: mosqueIdA, name: "Zakat", restrictionType: "RESTRICTED" },
        ])
        .returning();

      await db.insert(financialTransactions).values([
        {
          mosqueId: mosqueIdA,
          txNumber: "TX-2026-9001",
          type: "INCOME",
          txDate: "2026-03-01",
          accountId: cashAccount!.id,
          fundId: opsFund!.id,
          categoryId: openingCat!.id,
          amount: 1_000_000,
          description: "Saldo awal kas",
          status: "POSTED",
          createdBy: userId,
        },
        {
          mosqueId: mosqueIdA,
          txNumber: "TX-2026-9002",
          type: "INCOME",
          txDate: "2026-03-02",
          accountId: bankAccount!.id,
          fundId: zakatFund!.id,
          categoryId: openingCat!.id,
          amount: 500_000,
          description: "Penerimaan zakat",
          status: "POSTED",
          createdBy: userId,
        },
        {
          mosqueId: mosqueIdA,
          txNumber: "TX-2026-9003",
          type: "EXPENSE",
          txDate: "2026-03-03",
          accountId: cashAccount!.id,
          fundId: opsFund!.id,
          categoryId: expenseCat!.id,
          amount: 200_000,
          description: "Bayar listrik",
          status: "POSTED",
          createdBy: userId,
        },
        {
          mosqueId: mosqueIdA,
          txNumber: "TX-2026-9004",
          type: "TRANSFER",
          txDate: "2026-03-04",
          accountId: cashAccount!.id,
          destinationAccountId: bankAccount!.id,
          fundId: opsFund!.id,
          destinationFundId: zakatFund!.id,
          amount: 300_000,
          description: "Setor dan realokasi",
          status: "POSTED",
          createdBy: userId,
        },
        {
          mosqueId: mosqueIdA,
          txNumber: "TX-2026-9005",
          type: "EXPENSE",
          txDate: "2026-03-05",
          accountId: bankAccount!.id,
          fundId: zakatFund!.id,
          categoryId: expenseCat!.id,
          amount: 999_000,
          description: "Transaksi batal",
          status: "VOIDED",
          voidReason: "Salah input nominal",
          voidedBy: userId,
          voidedAt: new Date(),
          createdBy: userId,
        },
      ]);

      const mosqueATxs = await db
        .select()
        .from(financialTransactions)
        .where(eq(financialTransactions.mosqueId, mosqueIdA));

      const accountBalances = computeAccountBalances([cashAccount!, bankAccount!], mosqueATxs);
      const fundBalances = computeFundBalances([opsFund!, zakatFund!], mosqueATxs);

      expect(accountBalances.get(cashAccount!.id)).toBe(500_000);
      expect(accountBalances.get(bankAccount!.id)).toBe(800_000);
      expect(fundBalances.get(opsFund!.id)).toBe(500_000);
      expect(fundBalances.get(zakatFund!.id)).toBe(800_000);

      let zeroAmountRejected = false;
      try {
        await db.insert(financialTransactions).values({
          mosqueId: mosqueIdA,
          txNumber: "TX-2026-9099",
          type: "INCOME",
          txDate: "2026-03-06",
          accountId: cashAccount!.id,
          fundId: opsFund!.id,
          categoryId: openingCat!.id,
          amount: 0,
          description: "Nominal nol",
          status: "POSTED",
          createdBy: userId,
        });
      } catch {
        zeroAmountRejected = true;
      }
      expect(zeroAmountRejected).toBe(true);

      const snapshot = {
        totalBalance: 1_300_000,
        monthlyIncome: 1_500_000,
        monthlyExpense: 200_000,
        accounts: [],
        funds: [],
        verification: { totalPosted: 4, verified: 0, unverified: 4, needsClarification: 0 },
      };

      await db.insert(financialPeriodLocks).values({
        mosqueId: mosqueIdA,
        year: 2026,
        month: 3,
        status: "LOCKED",
        summarySnapshot: snapshot,
        lockedBy: userId,
      });

      let dupLockRejected = false;
      try {
        await db.insert(financialPeriodLocks).values({
          mosqueId: mosqueIdA,
          year: 2026,
          month: 3,
          status: "LOCKED",
          summarySnapshot: snapshot,
          lockedBy: userId,
        });
      } catch {
        dupLockRejected = true;
      }
      expect(dupLockRejected).toBe(true);

      let invalidMonthRejected = false;
      try {
        await db.insert(financialPeriodLocks).values({
          mosqueId: mosqueIdA,
          year: 2026,
          month: 13,
          status: "LOCKED",
          summarySnapshot: snapshot,
          lockedBy: userId,
        });
      } catch {
        invalidMonthRejected = true;
      }
      expect(invalidMonthRejected).toBe(true);

      const mosqueBAccounts = await db
        .select()
        .from(financialAccounts)
        .where(eq(financialAccounts.mosqueId, mosqueIdB));
      const mosqueBTxs = await db
        .select()
        .from(financialTransactions)
        .where(and(eq(financialTransactions.mosqueId, mosqueIdB)));
      expect(mosqueBAccounts.length).toBe(0);
      expect(mosqueBTxs.length).toBe(0);
    } finally {
      if (mosqueIdA) await db.delete(mosques).where(eq(mosques.id, mosqueIdA));
      if (mosqueIdB) await db.delete(mosques).where(eq(mosques.id, mosqueIdB));
      if (userId) await db.delete(users).where(eq(users.id, userId));
      await closeDb();
    }
  });
});
