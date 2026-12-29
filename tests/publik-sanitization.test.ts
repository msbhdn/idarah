import { describe, expect, test } from "bun:test";
import { DEFAULT_PUBLIC_SETTINGS, normalizePublicSettings } from "../src/db/schema/core";
import {
  computeVerificationBadge,
  sanitizePublicTransactions,
  sanitizePublicWorkPrograms,
  type RawPublicTransactionRow,
  type RawPublicWorkProgramRow,
} from "../src/modules/publik/server";

function makeTxRow(overrides: Partial<RawPublicTransactionRow> = {}): RawPublicTransactionRow {
  return {
    id: "tx-1",
    txDate: "2026-05-10",
    type: "INCOME",
    status: "POSTED",
    fundName: "Kas Operasional",
    fundRestrictionType: "UNRESTRICTED",
    categoryName: "Infaq Jumat",
    description: "Infaq kotak Jumat",
    counterpartyName: "Bpk. Ahmad",
    amount: 500_000,
    verificationStatus: "VERIFIED",
    ...overrides,
  };
}

function makeProgramRow(overrides: Partial<RawPublicWorkProgramRow> = {}): RawPublicWorkProgramRow {
  return {
    id: "prog-1",
    title: "Kajian Pekanan",
    description: "Kajian rutin",
    departmentName: "Dakwah",
    status: "IN_PROGRESS",
    progressPct: 60,
    targetOutput: "48 sesi/tahun",
    startDate: "2026-01-01",
    endDate: "2026-12-31",
    budgetAmount: 5_000_000,
    isPublic: true,
    ...overrides,
  };
}

describe("normalizePublicSettings", () => {
  test("merges missing show_program_budget to false on legacy JSON rows", () => {
    const legacy = {
      show_fund_balances: false,
      show_recent_transactions: true,
      anonymize_donors: false,
      show_verification_badge: true,
    };
    expect(normalizePublicSettings(legacy)).toEqual({
      show_fund_balances: false,
      show_recent_transactions: true,
      anonymize_donors: false,
      show_verification_badge: true,
      show_program_budget: false,
    });
    expect(normalizePublicSettings(null)).toEqual(DEFAULT_PUBLIC_SETTINGS);
  });
});

describe("sanitizePublicTransactions", () => {
  test("excludes TRANSFER and VOIDED, caps at 15 rows, masks INCOME donors only, and strips private fields", () => {
    const rows: RawPublicTransactionRow[] = [
      makeTxRow({ id: "void-1", status: "VOIDED" }),
      makeTxRow({ id: "transfer-1", type: "TRANSFER" }),
      makeTxRow({ id: "inc-1", type: "INCOME", counterpartyName: "Haji Sulaiman" }),
      makeTxRow({
        id: "exp-1",
        type: "EXPENSE",
        counterpartyName: "PLN",
        categoryName: "Listrik",
        description: "Tagihan listrik bulan Mei",
      }),
    ];

    for (let i = 0; i < 20; i++) {
      rows.push(
        Object.assign(makeTxRow({ id: `extra-${i}`, counterpartyName: `Donatur ${i}` }), {
          attachmentFileId: "secret-file",
          createdBy: "secret-user",
          verifiedBy: "secret-verifier",
          voidedBy: null,
          voidReason: null,
          verificationNote: "internal note",
        })
      );
    }

    const masked = sanitizePublicTransactions(rows, true);
    expect(masked).toHaveLength(15);
    expect(masked.some((tx) => tx.id === "void-1" || tx.id === "transfer-1")).toBe(false);
    expect(masked[0]?.displayCounterparty).toBe("Hamba Allah");
    expect(masked[1]?.type).toBe("EXPENSE");
    expect(masked[1]?.displayCounterparty).toBe("PLN");

    const allowedKeys = new Set([
      "id",
      "txDate",
      "type",
      "fundName",
      "fundRestrictionType",
      "categoryName",
      "description",
      "displayCounterparty",
      "amount",
      "verificationStatus",
    ]);
    for (const tx of masked) {
      for (const key of Object.keys(tx)) {
        expect(allowedKeys.has(key)).toBe(true);
      }
      expect("attachmentFileId" in tx).toBe(false);
      expect("createdBy" in tx).toBe(false);
      expect("verifiedBy" in tx).toBe(false);
      expect("voidedBy" in tx).toBe(false);
      expect("voidReason" in tx).toBe(false);
      expect("verificationNote" in tx).toBe(false);
    }

    const unmasked = sanitizePublicTransactions(rows.slice(0, 4), false);
    expect(unmasked).toHaveLength(2);
    expect(unmasked[0]?.displayCounterparty).toBe("Haji Sulaiman");
    expect(unmasked[1]?.displayCounterparty).toBe("PLN");
  });
});

describe("sanitizePublicWorkPrograms", () => {
  test("excludes non-public and non-approved statuses and hides budgets when disabled", () => {
    const programs: RawPublicWorkProgramRow[] = [
      makeProgramRow({ id: "priv", isPublic: false, status: "APPROVED" }),
      makeProgramRow({ id: "draft", status: "DRAFT" }),
      makeProgramRow({ id: "submitted", status: "SUBMITTED" }),
      makeProgramRow({ id: "cancelled", status: "CANCELLED" }),
      makeProgramRow({ id: "approved", status: "APPROVED", budgetAmount: 2_000_000 }),
      makeProgramRow({ id: "running", status: "IN_PROGRESS", budgetAmount: 4_000_000 }),
      makeProgramRow({ id: "done", status: "COMPLETED", budgetAmount: 6_000_000 }),
    ];
    const realizedMap = new Map<string, number>([
      ["running", 1_500_000],
      ["done", 5_800_000],
    ]);

    const hidden = sanitizePublicWorkPrograms(programs, realizedMap, false);
    expect(hidden.map((p) => p.id)).toEqual(["approved", "running", "done"]);
    for (const p of hidden) {
      expect(p.budgetAmount).toBeNull();
      expect(p.realizedAmount).toBeNull();
      expect("isPublic" in p).toBe(false);
    }

    const shown = sanitizePublicWorkPrograms(programs, realizedMap, true);
    expect(
      shown.map((p) => ({ id: p.id, budget: p.budgetAmount, realized: p.realizedAmount }))
    ).toEqual([
      { id: "approved", budget: 2_000_000, realized: 0 },
      { id: "running", budget: 4_000_000, realized: 1_500_000 },
      { id: "done", budget: 6_000_000, realized: 5_800_000 },
    ]);
  });
});

describe("computeVerificationBadge", () => {
  test("uses current year when posted transactions exist", () => {
    const badge = computeVerificationBadge(
      [
        { txDate: "2026-02-01", status: "POSTED", verificationStatus: "VERIFIED" },
        { txDate: "2026-03-01", status: "POSTED", verificationStatus: "UNVERIFIED" },
        { txDate: "2026-04-01", status: "VOIDED", verificationStatus: "VERIFIED" },
        { txDate: "2025-12-01", status: "POSTED", verificationStatus: "VERIFIED" },
      ],
      2026
    );
    expect(badge).toEqual({
      scope: "YEAR",
      year: 2026,
      totalPosted: 2,
      verifiedCount: 1,
      percentage: 50,
    });
  });

  test("falls back to all-time when current year has zero posted transactions", () => {
    const badge = computeVerificationBadge(
      [
        { txDate: "2025-10-01", status: "POSTED", verificationStatus: "VERIFIED" },
        { txDate: "2025-11-01", status: "POSTED", verificationStatus: "VERIFIED" },
        { txDate: "2025-12-01", status: "POSTED", verificationStatus: "NEEDS_CLARIFICATION" },
        { txDate: "2026-01-01", status: "VOIDED", verificationStatus: "UNVERIFIED" },
      ],
      2026
    );
    expect(badge).toEqual({
      scope: "ALL",
      year: 2026,
      totalPosted: 3,
      verifiedCount: 2,
      percentage: 67,
    });
  });

  test("returns 0% when there are no posted transactions", () => {
    expect(computeVerificationBadge([], 2026)).toEqual({
      scope: "ALL",
      year: 2026,
      totalPosted: 0,
      verifiedCount: 0,
      percentage: 0,
    });
  });
});
