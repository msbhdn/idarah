import { describe, expect, test } from "bun:test";
import { createRequire } from "node:module";
import { Readable } from "node:stream";
import ExcelJS from "exceljs";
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

const expectedSheetNames: Record<string, string[]> = {
  friday: ["Ringkasan Jumat", "Mutasi"],
  monthly: ["Ringkasan", "Per Akun", "Per Pos Dana", "Per Kategori"],
  annual: ["Ringkasan", "Per Akun", "Per Pos Dana", "Per Kategori"],
  isak35: ["Pos Dana ISAK 35"],
  proker: ["Realisasi Proker"],
};

async function loadWorkbook(bytes: Uint8Array): Promise<ExcelJS.Workbook> {
  const wb = new ExcelJS.Workbook();
  const copy = new Uint8Array(bytes);
  await wb.xlsx.load(copy.buffer);
  return wb;
}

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

  test("preserves XLSX structure, values, and number formats across report types", async () => {
    for (const [name, fixture] of fixtures) {
      const bytes = await generateFinanceReportExcel(mosque, fixture);
      const wb = await loadWorkbook(bytes);
      expect(wb.worksheets.map((ws) => ws.name)).toEqual(expectedSheetNames[name]!);
      for (const ws of wb.worksheets) {
        expect(ws.getRow(1).getCell(1).value).toBe(mosque.name);
      }

      if (name === "friday") {
        const summary = wb.getWorksheet("Ringkasan Jumat")!;
        expect(summary.getRow(7).getCell(2).value).toBe(23_000_000);
        expect(summary.getRow(7).getCell(2).numFmt).toBe('"Rp "#,##0');

        const mutasi = wb.getWorksheet("Mutasi")!;
        expect(mutasi.getRow(7).getCell(2).value).toBe("TX-2026-0001");
        expect(mutasi.getRow(7).getCell(10).value).toBe(4_500_000);
        expect(mutasi.getRow(7).getCell(10).numFmt).toBe('"Rp "#,##0');
        expect(mutasi.getRow(8).getCell(2).value).toBe("TX-2026-0002");
        expect(mutasi.getRow(8).getCell(10).value).toBe(1_250_000);
      } else if (name === "monthly" || name === "annual") {
        const summary = wb.getWorksheet("Ringkasan")!;
        expect(summary.getRow(7).getCell(2).value).toBe(23_000_000);
        expect(summary.getRow(7).getCell(2).numFmt).toBe('"Rp "#,##0');
        expect(summary.getRow(11).getCell(2).value).toBe(27_750_000);
        expect(summary.getRow(11).getCell(2).numFmt).toBe('"Rp "#,##0');
      } else if (name === "isak35") {
        const sheet = wb.getWorksheet("Pos Dana ISAK 35")!;
        expect(sheet.getRow(18).getCell(2).value).toBe(27_750_000);
        expect(sheet.getRow(18).getCell(2).numFmt).toBe('"Rp "#,##0');
      } else if (name === "proker") {
        const sheet = wb.getWorksheet("Realisasi Proker")!;
        expect(sheet.getRow(12).getCell(9).value).toBe(0.5);
        expect(sheet.getRow(12).getCell(9).numFmt).toBe("0%");
        expect(sheet.getRow(13).getCell(9).value).toBe(1.1);
        expect(sheet.getRow(13).getCell(9).numFmt).toBe("0%");
      }
    }
  });

  test("reads friday XLSX deterministically via unzipper Parse and Open.buffer", async () => {
    const bytes = await generateFinanceReportExcel(mosque, fridayFixture);
    const buffer = Buffer.from(bytes);
    const expectedEntries = [
      "xl/workbook.xml",
      "xl/sharedStrings.xml",
      "xl/styles.xml",
      "xl/worksheets/sheet1.xml",
      "xl/worksheets/sheet2.xml",
    ];

    const require = createRequire(import.meta.url);
    const unzipper = require("unzipper") as {
      Parse(opts: { forceStream: boolean }): NodeJS.ReadWriteStream;
      Open: { buffer(buf: Buffer): Promise<{ files: Array<{ path: string }> }> };
    };

    const zip = unzipper.Parse({ forceStream: true });
    Readable.from([buffer]).pipe(zip);
    const streamedPaths: string[] = [];
    for await (const rawEntry of zip) {
      const entry = rawEntry as unknown as { path: string; autodrain(): void };
      streamedPaths.push(entry.path);
      entry.autodrain();
    }
    for (const entryPath of expectedEntries) {
      expect(streamedPaths).toContain(entryPath);
    }

    const archive = await unzipper.Open.buffer(buffer);
    const openedPaths = archive.files.map((file) => file.path);
    for (const entryPath of expectedEntries) {
      expect(openedPaths).toContain(entryPath);
    }
  });

  test("writes x14 conditional formatting and generates v4 UUID via CfRuleExtXform", async () => {
    const wb = new ExcelJS.Workbook();
    const sheet = wb.addWorksheet("Conditional");
    sheet.getColumn(1).values = [10, 50, 90];
    sheet.addConditionalFormatting({
      ref: "A1:A3",
      rules: [
        {
          type: "iconSet",
          priority: 1,
          iconSet: "3Stars",
          custom: true,
          cfvo: [
            { type: "percent", value: 0 },
            { type: "percent", value: 33 },
            { type: "percent", value: 67 },
          ],
        },
      ],
    });

    const raw = new Uint8Array(await wb.xlsx.writeBuffer());
    expect(raw[0]).toBe(0x50);
    expect(raw[1]).toBe(0x4b);

    const reloaded = await loadWorkbook(raw);
    expect(reloaded.getWorksheet("Conditional")!.getCell("A1").value).toBe(10);

    const require = createRequire(import.meta.url);
    const CfRuleExtXform =
      require("exceljs/lib/xlsx/xform/sheet/cf-ext/cf-rule-ext-xform") as new () => {
        prepare(model: Record<string, unknown>): void;
      };
    const model: Record<string, unknown> = {
      type: "iconSet",
      priority: 1,
      iconSet: "3Stars",
      custom: true,
    };
    new CfRuleExtXform().prepare(model);
    expect(model.x14Id).toMatch(
      /^\{[0-9A-F]{8}-[0-9A-F]{4}-4[0-9A-F]{3}-[89AB][0-9A-F]{3}-[0-9A-F]{12}\}$/
    );
  });
});
