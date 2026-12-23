import { describe, expect, test } from "bun:test";
import { generateFinanceReportExcel } from "@/lib/excel/finance-report";
import { generateFinanceReportPdf, type MosqueReportHeader } from "@/lib/pdf/finance-report";
import type {
  FinanceReportData,
  FridayReportData,
  FundPeriodRow,
  Isak35ReportData,
  PeriodicReportData,
  ProkerRealizationReportData,
} from "@/types/keuangan";

const mosque: MosqueReportHeader = {
  name: "Masjid Al-Ikhlas",
  address: "Jl. Merdeka No. 10, Jakarta Pusat",
  phone: "021-5551234",
  email: "dkm@alikhlas.example",
};

const sampleFunds: FundPeriodRow[] = [
  {
    fundId: "fund-1",
    fundName: "Kas Operasional",
    restrictionType: "UNRESTRICTED",
    openingBalance: 15_000_000,
    inflows: 4_500_000,
    outflows: 1_250_000,
    transferIn: 0,
    transferOut: 500_000,
    transferNet: -500_000,
    closingBalance: 17_750_000,
  },
  {
    fundId: "fund-2",
    fundName: "Dana Zakat Fitrah",
    restrictionType: "RESTRICTED",
    openingBalance: 8_000_000,
    inflows: 2_000_000,
    outflows: 500_000,
    transferIn: 500_000,
    transferOut: 0,
    transferNet: 500_000,
    closingBalance: 10_000_000,
  },
];

const fridayFixture: FridayReportData = {
  reportType: "friday",
  fromDate: "2026-12-11",
  toDate: "2026-12-17",
  fridayDate: "2026-12-18",
  openingBalance: 23_000_000,
  totalIncome: 6_500_000,
  totalExpense: 1_750_000,
  totalTransferCount: 1,
  closingBalance: 27_750_000,
  unrestrictedClosing: 17_750_000,
  restrictedClosing: 10_000_000,
  funds: sampleFunds,
  transactions: [
    {
      id: "tx-1",
      txNumber: "TX-2026-0001",
      txDate: "2026-12-11",
      type: "INCOME",
      fundName: "Kas Operasional",
      fundRestrictionType: "UNRESTRICTED",
      categoryName: "Infaq Jumat",
      description: "Kotak infaq shalat Jumat",
      counterpartyName: "Jamaah",
      amount: 4_500_000,
      verificationStatus: "VERIFIED",
    },
    {
      id: "tx-2",
      txNumber: "TX-2026-0002",
      txDate: "2026-12-14",
      type: "EXPENSE",
      fundName: "Kas Operasional",
      fundRestrictionType: "UNRESTRICTED",
      categoryName: "Listrik & Air",
      description: "Pembayaran PLN Desember",
      counterpartyName: "PLN",
      amount: 1_250_000,
      verificationStatus: "UNVERIFIED",
    },
  ],
  verification: {
    totalPosted: 3,
    verified: 1,
    unverified: 1,
    needsClarification: 1,
  },
};

const monthlyFixture: PeriodicReportData = {
  reportType: "monthly",
  fromDate: "2026-12-01",
  toDate: "2026-12-31",
  label: "Desember 2026",
  year: 2026,
  month: 12,
  openingBalance: 23_000_000,
  totalIncome: 6_500_000,
  totalExpense: 1_750_000,
  netChange: 4_750_000,
  closingBalance: 27_750_000,
  accounts: [
    {
      accountId: "acc-1",
      accountName: "Kas Tunai DKM",
      accountType: "CASH",
      openingBalance: 5_000_000,
      inflows: 4_500_000,
      outflows: 1_250_000,
      transferIn: 0,
      transferOut: 1_000_000,
      transferNet: -1_000_000,
      closingBalance: 7_250_000,
    },
    {
      accountId: "acc-2",
      accountName: "BSI Giro Masjid",
      accountType: "BANK",
      openingBalance: 18_000_000,
      inflows: 2_000_000,
      outflows: 500_000,
      transferIn: 1_000_000,
      transferOut: 0,
      transferNet: 1_000_000,
      closingBalance: 20_500_000,
    },
  ],
  funds: sampleFunds,
  categories: [
    {
      categoryId: "cat-1",
      categoryName: "Infaq Jumat",
      type: "INCOME",
      total: 4_500_000,
      count: 1,
    },
    {
      categoryId: "cat-2",
      categoryName: "Listrik & Air",
      type: "EXPENSE",
      total: 1_250_000,
      count: 1,
    },
  ],
  verification: {
    totalPosted: 3,
    verified: 1,
    unverified: 2,
    needsClarification: 0,
  },
};

const annualFixture: PeriodicReportData = {
  ...monthlyFixture,
  reportType: "annual",
  fromDate: "2026-01-01",
  toDate: "2026-12-31",
  label: "Tahun 2026",
  month: null,
};

const isak35Fixture: Isak35ReportData = {
  reportType: "isak35",
  fromDate: "2026-01-01",
  toDate: "2026-12-31",
  unrestricted: {
    rows: [sampleFunds[0]!],
    openingBalance: 15_000_000,
    inflows: 4_500_000,
    outflows: 1_250_000,
    transferNet: -500_000,
    closingBalance: 17_750_000,
  },
  restricted: {
    rows: [sampleFunds[1]!],
    openingBalance: 8_000_000,
    inflows: 2_000_000,
    outflows: 500_000,
    transferNet: 500_000,
    closingBalance: 10_000_000,
  },
  grandTotalOpening: 23_000_000,
  grandTotalClosing: 27_750_000,
  verification: {
    totalPosted: 3,
    verified: 2,
    unverified: 1,
    needsClarification: 0,
  },
};

const prokerFixture: ProkerRealizationReportData = {
  reportType: "proker",
  boardPeriodId: "00000000-0000-4000-8000-000000000001",
  periodLabel: "Periode 2025-2028",
  totalBudget: 25_000_000,
  totalRealizedExpense: 18_500_000,
  totalLinkedIncome: 12_000_000,
  rows: [
    {
      workProgramId: "wp-1",
      title: "Renovasi Tempat Wudhu",
      departmentId: "dept-1",
      departmentName: "Sarana & Prasarana",
      periodId: "00000000-0000-4000-8000-000000000001",
      periodName: "Periode 2025-2028",
      status: "IN_PROGRESS",
      budgetAmount: 15_000_000,
      realizedExpense: 7_500_000,
      linkedIncome: 8_000_000,
      remainingBudget: 7_500_000,
      absorptionPct: 50,
      isOverBudget: false,
    },
    {
      workProgramId: "wp-2",
      title: "Kajian Akbar Ramadhan",
      departmentId: "dept-2",
      departmentName: "Dakwah & Pendidikan",
      periodId: "00000000-0000-4000-8000-000000000001",
      periodName: "Periode 2025-2028",
      status: "COMPLETED",
      budgetAmount: 10_000_000,
      realizedExpense: 11_000_000,
      linkedIncome: 4_000_000,
      remainingBudget: -1_000_000,
      absorptionPct: 110,
      isOverBudget: true,
    },
  ],
};

const fixtures: Array<[string, FinanceReportData]> = [
  ["friday", fridayFixture],
  ["monthly", monthlyFixture],
  ["annual", annualFixture],
  ["isak35", isak35Fixture],
  ["proker", prokerFixture],
];

const pdfHeaderDecoder = new TextDecoder();

describe("keuangan export generators", () => {
  for (const [name, fixture] of fixtures) {
    test(`generates valid PDF for ${name} report`, () => {
      const bytes = generateFinanceReportPdf(mosque, fixture);
      expect(bytes.byteLength).toBeGreaterThan(500);
      expect(pdfHeaderDecoder.decode(bytes.slice(0, 5))).toBe("%PDF-");
    });

    test(`generates valid XLSX for ${name} report`, async () => {
      const bytes = await generateFinanceReportExcel(mosque, fixture);
      expect(bytes.byteLength).toBeGreaterThan(1000);
      expect(bytes[0]).toBe(0x50);
      expect(bytes[1]).toBe(0x4b);
    });
  }
});
