import { describe, expect, test } from "bun:test";
import {
  addDaysIso,
  computeAccountPeriodRows,
  computeCategoryPeriodRows,
  computeFundPeriodRows,
  computeIsak35Summary,
  computeProkerRealizationRows,
  computeVerificationSummary,
  getDefaultFridayRange,
  getMonthRange,
  getRangeForFriday,
  getYearRange,
  type ReportAccountInput,
  type ReportFundInput,
  type ReportProgramInput,
  type ReportTxInput,
} from "@/modules/keuangan/reports";

describe("date range helpers", () => {
  test("addDaysIso handles month and leap year boundaries in UTC", () => {
    expect(addDaysIso("2024-03-01", -1)).toBe("2024-02-29");
    expect(addDaysIso("2026-03-01", -1)).toBe("2026-02-28");
    expect(addDaysIso("2026-12-31", 1)).toBe("2027-01-01");
  });

  test("getDefaultFridayRange computes latest Friday in Asia/Jakarta", () => {
    expect(getDefaultFridayRange(new Date("2026-12-18T05:00:00Z"))).toEqual({
      fridayDate: "2026-12-18",
      fromDate: "2026-12-11",
      toDate: "2026-12-17",
    });

    expect(getDefaultFridayRange(new Date("2026-12-19T05:00:00Z"))).toEqual({
      fridayDate: "2026-12-18",
      fromDate: "2026-12-11",
      toDate: "2026-12-17",
    });

    expect(getDefaultFridayRange(new Date("2026-12-17T05:00:00Z"))).toEqual({
      fridayDate: "2026-12-11",
      fromDate: "2026-12-04",
      toDate: "2026-12-10",
    });

    expect(getDefaultFridayRange(new Date("2026-12-20T05:00:00Z"))).toEqual({
      fridayDate: "2026-12-18",
      fromDate: "2026-12-11",
      toDate: "2026-12-17",
    });

    expect(getDefaultFridayRange(new Date("2026-12-17T17:00:00Z"))).toEqual({
      fridayDate: "2026-12-18",
      fromDate: "2026-12-11",
      toDate: "2026-12-17",
    });
  });

  test("getRangeForFriday, getMonthRange, and getYearRange return exact bounds", () => {
    expect(getRangeForFriday("2026-12-25")).toEqual({
      fridayDate: "2026-12-25",
      fromDate: "2026-12-18",
      toDate: "2026-12-24",
    });
    expect(getMonthRange(2024, 2)).toEqual({ fromDate: "2024-02-01", toDate: "2024-02-29" });
    expect(getMonthRange(2026, 4)).toEqual({ fromDate: "2026-04-01", toDate: "2026-04-30" });
    expect(getYearRange(2026)).toEqual({ fromDate: "2026-01-01", toDate: "2026-12-31" });
    expect(() => getMonthRange(2026, 13)).toThrow();
  });
});

describe("fund, account, category, verification, and ISAK 35 aggregations", () => {
  const accounts: ReportAccountInput[] = [
    { id: "acc-cash", name: "Kas Tunai", accountType: "CASH" },
    { id: "acc-bank", name: "Bank Syariah", accountType: "BANK" },
  ];
  const funds: ReportFundInput[] = [
    { id: "fund-ops", name: "Operasional", restrictionType: "UNRESTRICTED" },
    { id: "fund-yatim", name: "Santunan Yatim", restrictionType: "RESTRICTED" },
  ];

  const transactions: ReportTxInput[] = [
    {
      type: "INCOME",
      status: "POSTED",
      txDate: "2026-12-05",
      accountId: "acc-cash",
      destinationAccountId: null,
      fundId: "fund-ops",
      destinationFundId: null,
      categoryId: "cat-infaq",
      categoryName: "Infaq Jumat",
      amount: 1_000_000,
      verificationStatus: "VERIFIED",
    },
    {
      type: "INCOME",
      status: "POSTED",
      txDate: "2026-12-08",
      accountId: "acc-bank",
      destinationAccountId: null,
      fundId: "fund-yatim",
      destinationFundId: null,
      categoryId: "cat-yatim",
      categoryName: "Donasi Yatim",
      amount: 500_000,
      verificationStatus: "VERIFIED",
    },
    {
      type: "INCOME",
      status: "POSTED",
      txDate: "2026-12-12",
      accountId: "acc-cash",
      destinationAccountId: null,
      fundId: "fund-ops",
      destinationFundId: null,
      categoryId: "cat-infaq",
      categoryName: "Infaq Jumat",
      amount: 600_000,
      verificationStatus: "VERIFIED",
    },
    {
      type: "EXPENSE",
      status: "POSTED",
      txDate: "2026-12-14",
      accountId: "acc-cash",
      destinationAccountId: null,
      fundId: "fund-ops",
      destinationFundId: null,
      categoryId: "cat-listrik",
      categoryName: "Listrik & Air",
      amount: 250_000,
      verificationStatus: "UNVERIFIED",
    },
    {
      type: "TRANSFER",
      status: "POSTED",
      txDate: "2026-12-15",
      accountId: "acc-cash",
      destinationAccountId: "acc-bank",
      fundId: "fund-ops",
      destinationFundId: "fund-yatim",
      amount: 200_000,
      verificationStatus: "NEEDS_CLARIFICATION",
    },
    {
      type: "INCOME",
      status: "VOIDED",
      txDate: "2026-12-16",
      accountId: "acc-cash",
      destinationAccountId: null,
      fundId: "fund-ops",
      destinationFundId: null,
      amount: 9_000_000,
      verificationStatus: "UNVERIFIED",
    },
    {
      type: "INCOME",
      status: "POSTED",
      txDate: "2026-12-20",
      accountId: "acc-bank",
      destinationAccountId: null,
      fundId: "fund-ops",
      destinationFundId: null,
      amount: 400_000,
      verificationStatus: "VERIFIED",
    },
  ];

  test("preserves period continuity, excludes VOIDED and out-of-range rows, and keeps account/fund parity", () => {
    const fundRows = computeFundPeriodRows(funds, transactions, "2026-12-11", "2026-12-17");
    const accountRows = computeAccountPeriodRows(
      accounts,
      transactions,
      "2026-12-11",
      "2026-12-17"
    );

    for (const row of [...fundRows, ...accountRows]) {
      expect(row.transferNet).toBe(row.transferIn - row.transferOut);
      expect(row.openingBalance + row.inflows - row.outflows + row.transferNet).toBe(
        row.closingBalance
      );
    }

    expect(fundRows.find((r) => r.fundId === "fund-ops")).toEqual({
      fundId: "fund-ops",
      fundName: "Operasional",
      restrictionType: "UNRESTRICTED",
      openingBalance: 1_000_000,
      inflows: 600_000,
      outflows: 250_000,
      transferIn: 0,
      transferOut: 200_000,
      transferNet: -200_000,
      closingBalance: 1_150_000,
    });
    expect(fundRows.find((r) => r.fundId === "fund-yatim")).toEqual({
      fundId: "fund-yatim",
      fundName: "Santunan Yatim",
      restrictionType: "RESTRICTED",
      openingBalance: 500_000,
      inflows: 0,
      outflows: 0,
      transferIn: 200_000,
      transferOut: 0,
      transferNet: 200_000,
      closingBalance: 700_000,
    });

    const sumFundsClosing = fundRows.reduce((s, r) => s + r.closingBalance, 0);
    const sumAccountsClosing = accountRows.reduce((s, r) => s + r.closingBalance, 0);
    expect(sumFundsClosing).toBe(1_850_000);
    expect(sumAccountsClosing).toBe(sumFundsClosing);

    const categories = computeCategoryPeriodRows(transactions, "2026-12-11", "2026-12-17");
    expect(categories).toEqual([
      {
        categoryId: "cat-infaq",
        categoryName: "Infaq Jumat",
        type: "INCOME",
        total: 600_000,
        count: 1,
      },
      {
        categoryId: "cat-listrik",
        categoryName: "Listrik & Air",
        type: "EXPENSE",
        total: 250_000,
        count: 1,
      },
    ]);

    expect(computeVerificationSummary(transactions, "2026-12-11", "2026-12-17")).toEqual({
      totalPosted: 3,
      verified: 1,
      unverified: 1,
      needsClarification: 1,
    });
  });

  test("computeIsak35Summary strictly separates UNRESTRICTED and RESTRICTED", () => {
    const fundRows = computeFundPeriodRows(funds, transactions, "2026-12-11", "2026-12-17");
    const summary = computeIsak35Summary(fundRows);

    expect(summary.unrestricted.rows.map((r) => r.fundId)).toEqual(["fund-ops"]);
    expect(summary.unrestricted.openingBalance).toBe(1_000_000);
    expect(summary.unrestricted.inflows).toBe(600_000);
    expect(summary.unrestricted.outflows).toBe(250_000);
    expect(summary.unrestricted.transferNet).toBe(-200_000);
    expect(summary.unrestricted.closingBalance).toBe(1_150_000);

    expect(summary.restricted.rows.map((r) => r.fundId)).toEqual(["fund-yatim"]);
    expect(summary.restricted.openingBalance).toBe(500_000);
    expect(summary.restricted.inflows).toBe(0);
    expect(summary.restricted.outflows).toBe(0);
    expect(summary.restricted.transferNet).toBe(200_000);
    expect(summary.restricted.closingBalance).toBe(700_000);

    expect(summary.grandTotalOpening).toBe(1_500_000);
    expect(summary.grandTotalClosing).toBe(1_850_000);
  });
});

describe("computeProkerRealizationRows", () => {
  test("handles zero budget, over-budget, linked income, and excludes cancelled programs", () => {
    const programs: ReportProgramInput[] = [
      {
        id: "p-zero",
        title: "Kajian Subuh",
        departmentId: "d-dakwah",
        departmentName: "Dakwah",
        periodId: "bp-1",
        periodName: "2026-2029",
        status: "IN_PROGRESS",
        budgetAmount: 0,
      },
      {
        id: "p-over",
        title: "Renovasi Atap",
        departmentId: "d-sarpras",
        departmentName: "Sarpras",
        periodId: "bp-1",
        periodName: "2026-2029",
        status: "APPROVED",
        budgetAmount: 1_000_000,
      },
      {
        id: "p-cancel",
        title: "Program Batal",
        departmentId: "d-dakwah",
        departmentName: "Dakwah",
        periodId: "bp-1",
        periodName: "2026-2029",
        status: "CANCELLED",
        budgetAmount: 5_000_000,
      },
    ];

    const txs: Array<Pick<ReportTxInput, "type" | "status" | "workProgramId" | "amount">> = [
      { type: "EXPENSE", status: "POSTED", workProgramId: "p-zero", amount: 150_000 },
      { type: "INCOME", status: "POSTED", workProgramId: "p-over", amount: 800_000 },
      { type: "EXPENSE", status: "POSTED", workProgramId: "p-over", amount: 1_250_000 },
      { type: "EXPENSE", status: "VOIDED", workProgramId: "p-over", amount: 500_000 },
      { type: "TRANSFER", status: "POSTED", workProgramId: "p-over", amount: 300_000 },
      { type: "EXPENSE", status: "POSTED", workProgramId: "p-cancel", amount: 200_000 },
    ];

    const rows = computeProkerRealizationRows(programs, txs);
    expect(rows).toHaveLength(2);

    expect(rows[0]).toEqual({
      workProgramId: "p-zero",
      title: "Kajian Subuh",
      departmentId: "d-dakwah",
      departmentName: "Dakwah",
      periodId: "bp-1",
      periodName: "2026-2029",
      status: "IN_PROGRESS",
      budgetAmount: 0,
      realizedExpense: 150_000,
      linkedIncome: 0,
      remainingBudget: -150_000,
      absorptionPct: null,
      isOverBudget: false,
    });

    expect(rows[1]).toEqual({
      workProgramId: "p-over",
      title: "Renovasi Atap",
      departmentId: "d-sarpras",
      departmentName: "Sarpras",
      periodId: "bp-1",
      periodName: "2026-2029",
      status: "APPROVED",
      budgetAmount: 1_000_000,
      realizedExpense: 1_250_000,
      linkedIncome: 800_000,
      remainingBudget: -250_000,
      absorptionPct: 125,
      isOverBudget: true,
    });
  });
});
