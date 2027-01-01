import { describe, expect, test } from "bun:test";
import {
  buildPaginationItems,
  canEditTransaction,
  computeAccountBalances,
  computeFundBalances,
  computePaginationMeta,
  DEFAULT_TX_PAGE_SIZE,
  extractYearMonth,
  formatTxNumber,
  getCurrentJakartaYearMonth,
  isFutureMonth,
  isLinkableWorkProgramStatus,
  TX_PAGE_SIZES,
  validateTransferRule,
  type BalanceTxInput,
} from "@/modules/keuangan/rules";

describe("formatTxNumber", () => {
  test("pads sequence to 4 digits and preserves larger numbers", () => {
    expect(formatTxNumber(2026, 1)).toBe("TX-2026-0001");
    expect(formatTxNumber(2026, 42)).toBe("TX-2026-0042");
    expect(formatTxNumber(2026, 12345)).toBe("TX-2026-12345");
  });
});

describe("extractYearMonth", () => {
  test("parses valid YYYY-MM-DD dates", () => {
    expect(extractYearMonth("2026-01-05")).toEqual({ year: 2026, month: 1 });
    expect(extractYearMonth("2026-12-31")).toEqual({ year: 2026, month: 12 });
  });

  test("throws on invalid format or out-of-range month", () => {
    expect(() => extractYearMonth("2026-1-5")).toThrow();
    expect(() => extractYearMonth("2026/01/05")).toThrow();
    expect(() => extractYearMonth("2026-00-01")).toThrow();
    expect(() => extractYearMonth("2026-13-01")).toThrow();
  });
});

describe("getCurrentJakartaYearMonth & isFutureMonth", () => {
  test("uses Asia/Jakarta timezone boundary (UTC+7)", () => {
    const justBeforeJakartaMidnight = new Date("2026-06-30T16:59:59Z");
    const justAfterJakartaMidnight = new Date("2026-06-30T17:00:00Z");

    expect(getCurrentJakartaYearMonth(justBeforeJakartaMidnight)).toEqual({
      year: 2026,
      month: 6,
    });
    expect(getCurrentJakartaYearMonth(justAfterJakartaMidnight)).toEqual({
      year: 2026,
      month: 7,
    });

    expect(isFutureMonth(2026, 6, justBeforeJakartaMidnight)).toBe(false);
    expect(isFutureMonth(2026, 7, justBeforeJakartaMidnight)).toBe(true);
    expect(isFutureMonth(2026, 7, justAfterJakartaMidnight)).toBe(false);
    expect(isFutureMonth(2027, 1, justAfterJakartaMidnight)).toBe(true);
    expect(isFutureMonth(2025, 12, justAfterJakartaMidnight)).toBe(false);
  });
});

describe("canEditTransaction", () => {
  test("allows editing only when POSTED and UNVERIFIED or NEEDS_CLARIFICATION", () => {
    expect(canEditTransaction({ status: "POSTED", verificationStatus: "UNVERIFIED" })).toBe(true);
    expect(
      canEditTransaction({ status: "POSTED", verificationStatus: "NEEDS_CLARIFICATION" })
    ).toBe(true);
    expect(canEditTransaction({ status: "POSTED", verificationStatus: "VERIFIED" })).toBe(false);
    expect(canEditTransaction({ status: "VOIDED", verificationStatus: "UNVERIFIED" })).toBe(false);
    expect(
      canEditTransaction({ status: "VOIDED", verificationStatus: "NEEDS_CLARIFICATION" })
    ).toBe(false);
  });
});

describe("isLinkableWorkProgramStatus", () => {
  test("allows APPROVED, IN_PROGRESS, and COMPLETED only", () => {
    expect(isLinkableWorkProgramStatus("APPROVED")).toBe(true);
    expect(isLinkableWorkProgramStatus("IN_PROGRESS")).toBe(true);
    expect(isLinkableWorkProgramStatus("COMPLETED")).toBe(true);

    expect(isLinkableWorkProgramStatus("DRAFT")).toBe(false);
    expect(isLinkableWorkProgramStatus("SUBMITTED")).toBe(false);
    expect(isLinkableWorkProgramStatus("CANCELLED")).toBe(false);
  });
});

describe("validateTransferRule", () => {
  test("rejects identical source and destination account+fund", () => {
    const result = validateTransferRule({
      accountId: "acc-1",
      destinationAccountId: "acc-1",
      fundId: "fund-1",
      destinationFundId: "fund-1",
      sourceFundRestriction: "UNRESTRICTED",
      destinationFundRestriction: "UNRESTRICTED",
    });
    expect(result.ok).toBe(false);
  });

  test("requires >= 5 char reason for RESTRICTED -> UNRESTRICTED transfer", () => {
    expect(
      validateTransferRule({
        accountId: "acc-1",
        destinationAccountId: "acc-1",
        fundId: "fund-r",
        destinationFundId: "fund-u",
        sourceFundRestriction: "RESTRICTED",
        destinationFundRestriction: "UNRESTRICTED",
        transferReason: "  abcd ",
      }).ok
    ).toBe(false);

    expect(
      validateTransferRule({
        accountId: "acc-1",
        destinationAccountId: "acc-2",
        fundId: "fund-r",
        destinationFundId: "fund-u",
        sourceFundRestriction: "RESTRICTED",
        destinationFundRestriction: "UNRESTRICTED",
        transferReason: "Keputusan rapat DKM",
      })
    ).toEqual({ ok: true, isRestrictedToUnrestricted: true });
  });

  test("allows UNRESTRICTED -> RESTRICTED and same-restriction transfers without reason", () => {
    expect(
      validateTransferRule({
        accountId: "acc-1",
        destinationAccountId: "acc-1",
        fundId: "fund-u",
        destinationFundId: "fund-r",
        sourceFundRestriction: "UNRESTRICTED",
        destinationFundRestriction: "RESTRICTED",
        transferReason: "",
      })
    ).toEqual({ ok: true, isRestrictedToUnrestricted: false });

    expect(
      validateTransferRule({
        accountId: "acc-1",
        destinationAccountId: "acc-2",
        fundId: "fund-u",
        destinationFundId: "fund-u",
        sourceFundRestriction: "UNRESTRICTED",
        destinationFundRestriction: "UNRESTRICTED",
      })
    ).toEqual({ ok: true, isRestrictedToUnrestricted: false });
  });
});

describe("computeAccountBalances & computeFundBalances", () => {
  test("computes INCOME, EXPENSE, TRANSFER variants, skips VOIDED, and maintains balance parity", () => {
    const accounts = [{ id: "cash" }, { id: "bank" }, { id: "ewallet" }];
    const funds = [{ id: "ops" }, { id: "yatim" }];
    const transactions: BalanceTxInput[] = [
      {
        type: "INCOME",
        status: "POSTED",
        accountId: "cash",
        destinationAccountId: null,
        fundId: "ops",
        destinationFundId: null,
        amount: 1_000_000,
      },
      {
        type: "INCOME",
        status: "POSTED",
        accountId: "ewallet",
        destinationAccountId: null,
        fundId: "yatim",
        destinationFundId: null,
        amount: 500_000,
      },
      {
        type: "EXPENSE",
        status: "POSTED",
        accountId: "cash",
        destinationAccountId: null,
        fundId: "ops",
        destinationFundId: null,
        amount: 200_000,
      },
      {
        type: "TRANSFER",
        status: "POSTED",
        accountId: "cash",
        destinationAccountId: "bank",
        fundId: "ops",
        destinationFundId: null,
        amount: 300_000,
      },
      {
        type: "TRANSFER",
        status: "POSTED",
        accountId: "bank",
        destinationAccountId: null,
        fundId: "ops",
        destinationFundId: "yatim",
        amount: 100_000,
      },
      {
        type: "TRANSFER",
        status: "POSTED",
        accountId: "ewallet",
        destinationAccountId: "bank",
        fundId: "yatim",
        destinationFundId: "ops",
        amount: 150_000,
      },
      {
        type: "INCOME",
        status: "VOIDED",
        accountId: "cash",
        destinationAccountId: null,
        fundId: "ops",
        destinationFundId: null,
        amount: 9_999_999,
      },
    ];

    const accountBalances = computeAccountBalances(accounts, transactions);
    const fundBalances = computeFundBalances(funds, transactions);

    expect(accountBalances.get("cash")).toBe(500_000);
    expect(accountBalances.get("bank")).toBe(450_000);
    expect(accountBalances.get("ewallet")).toBe(350_000);

    expect(fundBalances.get("ops")).toBe(850_000);
    expect(fundBalances.get("yatim")).toBe(450_000);

    const totalAccounts = [...accountBalances.values()].reduce((sum, v) => sum + v, 0);
    const totalFunds = [...fundBalances.values()].reduce((sum, v) => sum + v, 0);
    expect(totalAccounts).toBe(1_300_000);
    expect(totalFunds).toBe(totalAccounts);
  });
});

describe("pagination helpers", () => {
  test("exports expected page size constants", () => {
    expect(TX_PAGE_SIZES).toEqual([10, 20, 50]);
    expect(DEFAULT_TX_PAGE_SIZE).toBe(20);
  });

  test("computePaginationMeta handles empty, exact multiples, partial last page, and clamping", () => {
    expect(computePaginationMeta(0, 1, 20)).toEqual({
      page: 1,
      pageSize: 20,
      totalCount: 0,
      totalPages: 1,
      startItem: 0,
      endItem: 0,
    });
    expect(computePaginationMeta(0, 5, 20)).toEqual({
      page: 1,
      pageSize: 20,
      totalCount: 0,
      totalPages: 1,
      startItem: 0,
      endItem: 0,
    });
    expect(computePaginationMeta(40, 2, 20)).toEqual({
      page: 2,
      pageSize: 20,
      totalCount: 40,
      totalPages: 2,
      startItem: 21,
      endItem: 40,
    });
    expect(computePaginationMeta(45, 3, 20)).toEqual({
      page: 3,
      pageSize: 20,
      totalCount: 45,
      totalPages: 3,
      startItem: 41,
      endItem: 45,
    });
    expect(computePaginationMeta(45, 0, 20)).toEqual({
      page: 1,
      pageSize: 20,
      totalCount: 45,
      totalPages: 3,
      startItem: 1,
      endItem: 20,
    });
    expect(computePaginationMeta(45, 99, 20)).toEqual({
      page: 3,
      pageSize: 20,
      totalCount: 45,
      totalPages: 3,
      startItem: 41,
      endItem: 45,
    });
  });

  test("buildPaginationItems handles <= 7 pages, edges, middle, and gap === 2", () => {
    expect(buildPaginationItems(1, 1)).toEqual([1]);
    expect(buildPaginationItems(3, 5)).toEqual([1, 2, 3, 4, 5]);
    expect(buildPaginationItems(4, 7)).toEqual([1, 2, 3, 4, 5, 6, 7]);
    expect(buildPaginationItems(1, 10)).toEqual([1, 2, "ellipsis", 10]);
    expect(buildPaginationItems(2, 10)).toEqual([1, 2, 3, "ellipsis", 10]);
    expect(buildPaginationItems(4, 10)).toEqual([1, 2, 3, 4, 5, "ellipsis", 10]);
    expect(buildPaginationItems(5, 10)).toEqual([1, "ellipsis", 4, 5, 6, "ellipsis", 10]);
    expect(buildPaginationItems(7, 10)).toEqual([1, "ellipsis", 6, 7, 8, 9, 10]);
    expect(buildPaginationItems(10, 10)).toEqual([1, "ellipsis", 9, 10]);
  });
});
