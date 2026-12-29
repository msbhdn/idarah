import ExcelJS from "exceljs";
import { formatDate } from "@/lib/format";
import type { MosqueReportHeader } from "@/lib/pdf/finance-report";
import { WORK_PROGRAM_STATUS_LABELS } from "@/modules/kelembagaan/rules";
import {
  ACCOUNT_TYPE_LABELS,
  FUND_RESTRICTION_LABELS,
  VERIFICATION_STATUS_LABELS,
} from "@/modules/keuangan/rules";
import type {
  FinanceReportData,
  FridayReportData,
  FundPeriodRow,
  Isak35ReportData,
  PeriodicReportData,
  ProkerRealizationReportData,
  ReportVerificationSummary,
} from "@/types/keuangan";

const RUPIAH_NUM_FMT = '"Rp "#,##0';
const PERCENT_NUM_FMT = "0%";
const HEADER_FILL: ExcelJS.Fill = {
  type: "pattern",
  pattern: "solid",
  fgColor: { argb: "FFF1F5F9" },
};
const SUBTOTAL_FILL: ExcelJS.Fill = {
  type: "pattern",
  pattern: "solid",
  fgColor: { argb: "FFE2E8F0" },
};
const THIN_BORDER: Partial<ExcelJS.Borders> = {
  bottom: { style: "thin", color: { argb: "FFCBD5E1" } },
};

function styleHeaderRow(row: ExcelJS.Row, colCount: number): void {
  row.font = { bold: true, size: 10, color: { argb: "FF0F172A" } };
  row.alignment = { vertical: "middle" };
  row.height = 20;
  for (let col = 1; col <= colCount; col += 1) {
    const cell = row.getCell(col);
    cell.fill = HEADER_FILL;
    cell.border = THIN_BORDER;
  }
}

function styleSubtotalRow(row: ExcelJS.Row, colCount: number): void {
  row.font = { bold: true, size: 10, color: { argb: "FF0F172A" } };
  for (let col = 1; col <= colCount; col += 1) {
    const cell = row.getCell(col);
    cell.fill = SUBTOTAL_FILL;
    cell.border = THIN_BORDER;
  }
}

function formatCurrencyCells(row: ExcelJS.Row, cols: number[]): void {
  for (const col of cols) {
    row.getCell(col).numFmt = RUPIAH_NUM_FMT;
  }
}

function addSheetHeader(
  sheet: ExcelJS.Worksheet,
  mosque: MosqueReportHeader,
  title: string,
  period: string
): void {
  const titleRow = sheet.addRow([mosque.name]);
  titleRow.font = { bold: true, size: 14, color: { argb: "FF0F172A" } };

  const contactParts = [mosque.address, mosque.phone, mosque.email]
    .map((part) => part?.trim())
    .filter((part): part is string => Boolean(part));
  if (contactParts.length > 0) {
    const contactRow = sheet.addRow([contactParts.join(" | ")]);
    contactRow.font = { size: 9, color: { argb: "FF64748B" } };
  }

  const reportRow = sheet.addRow([title]);
  reportRow.font = { bold: true, size: 11, color: { argb: "FF0F172A" } };

  const periodRow = sheet.addRow([period]);
  periodRow.font = { size: 9, color: { argb: "FF475569" } };

  sheet.addRow([]);
}

function addSectionLabel(sheet: ExcelJS.Worksheet, text: string): void {
  const row = sheet.addRow([text]);
  row.font = { bold: true, size: 10, color: { argb: "FF0F172A" } };
}

function addVerificationBlock(sheet: ExcelJS.Worksheet, summary: ReportVerificationSummary): void {
  sheet.addRow([]);
  addSectionLabel(sheet, "Ringkasan Verifikasi");
  sheet.addRow(["Total Transaksi Tercatat", summary.totalPosted]);
  sheet.addRow(["Terverifikasi", summary.verified]);
  sheet.addRow(["Belum Diverifikasi", summary.unverified]);
  sheet.addRow(["Perlu Klarifikasi", summary.needsClarification]);
}

function appendFundRows(
  sheet: ExcelJS.Worksheet,
  rows: FundPeriodRow[],
  subtotalLabel: string,
  subtotal: {
    openingBalance: number;
    inflows: number;
    outflows: number;
    transferNet: number;
    closingBalance: number;
  }
): void {
  const header = sheet.addRow([
    "Pos Dana",
    "Saldo Awal",
    "Penerimaan",
    "Pengeluaran",
    "Mutasi Bersih",
    "Saldo Akhir",
  ]);
  styleHeaderRow(header, 6);

  for (const fund of rows) {
    const dataRow = sheet.addRow([
      fund.fundName,
      fund.openingBalance,
      fund.inflows,
      fund.outflows,
      fund.transferNet,
      fund.closingBalance,
    ]);
    formatCurrencyCells(dataRow, [2, 3, 4, 5, 6]);
  }

  const subRow = sheet.addRow([
    subtotalLabel,
    subtotal.openingBalance,
    subtotal.inflows,
    subtotal.outflows,
    subtotal.transferNet,
    subtotal.closingBalance,
  ]);
  styleSubtotalRow(subRow, 6);
  formatCurrencyCells(subRow, [2, 3, 4, 5, 6]);
}

function sumFundRows(rows: FundPeriodRow[]) {
  return rows.reduce(
    (acc, r) => ({
      openingBalance: acc.openingBalance + r.openingBalance,
      inflows: acc.inflows + r.inflows,
      outflows: acc.outflows + r.outflows,
      transferNet: acc.transferNet + r.transferNet,
      closingBalance: acc.closingBalance + r.closingBalance,
    }),
    { openingBalance: 0, inflows: 0, outflows: 0, transferNet: 0, closingBalance: 0 }
  );
}

function setWidths(sheet: ExcelJS.Worksheet, widths: number[]): void {
  widths.forEach((width, index) => {
    sheet.getColumn(index + 1).width = width;
  });
}

function buildFridayWorkbook(
  workbook: ExcelJS.Workbook,
  mosque: MosqueReportHeader,
  report: FridayReportData
): void {
  const period = `Periode ${formatDate(report.fromDate)} - ${formatDate(report.toDate)} (Jumat: ${formatDate(report.fridayDate)})`;
  const summarySheet = workbook.addWorksheet("Ringkasan Jumat");
  addSheetHeader(summarySheet, mosque, "Laporan Kas Jumat", period);

  const kpiHeader = summarySheet.addRow(["Ringkasan", "Nilai"]);
  styleHeaderRow(kpiHeader, 2);

  const kpiRows: Array<[string, number]> = [
    ["Saldo Awal", report.openingBalance],
    ["Total Penerimaan Kas", report.totalIncome],
    ["Total Pengeluaran Kas", report.totalExpense],
    ["Saldo Akhir", report.closingBalance],
    ["Saldo Akhir Dana Tidak Terikat", report.unrestrictedClosing],
    ["Saldo Akhir Dana Terikat", report.restrictedClosing],
  ];
  for (const [label, value] of kpiRows) {
    const row = summarySheet.addRow([label, value]);
    row.getCell(2).numFmt = RUPIAH_NUM_FMT;
  }
  summarySheet.addRow(["Jumlah Transfer Internal", report.totalTransferCount]);

  summarySheet.addRow([]);
  const unrestricted = report.funds.filter((f) => f.restrictionType === "UNRESTRICTED");
  addSectionLabel(summarySheet, FUND_RESTRICTION_LABELS.UNRESTRICTED);
  appendFundRows(
    summarySheet,
    unrestricted,
    `Subtotal ${FUND_RESTRICTION_LABELS.UNRESTRICTED}`,
    sumFundRows(unrestricted)
  );

  summarySheet.addRow([]);
  const restricted = report.funds.filter((f) => f.restrictionType === "RESTRICTED");
  addSectionLabel(summarySheet, FUND_RESTRICTION_LABELS.RESTRICTED);
  appendFundRows(
    summarySheet,
    restricted,
    `Subtotal ${FUND_RESTRICTION_LABELS.RESTRICTED}`,
    sumFundRows(restricted)
  );

  addVerificationBlock(summarySheet, report.verification);
  setWidths(summarySheet, [36, 20, 20, 20, 20, 20]);

  const txSheet = workbook.addWorksheet("Mutasi");
  addSheetHeader(txSheet, mosque, "Mutasi Penerimaan & Pengeluaran Kas", period);
  const txHeader = txSheet.addRow([
    "Tanggal",
    "No. Transaksi",
    "Jenis",
    "Pos Dana",
    "Sifat Dana",
    "Kategori",
    "Keterangan",
    "Pihak Terkait",
    "Status Verifikasi",
    "Nominal",
  ]);
  styleHeaderRow(txHeader, 10);

  for (const tx of report.transactions) {
    const row = txSheet.addRow([
      formatDate(tx.txDate),
      tx.txNumber,
      tx.type === "INCOME" ? "Penerimaan" : "Pengeluaran",
      tx.fundName,
      FUND_RESTRICTION_LABELS[tx.fundRestrictionType],
      tx.categoryName ?? "Tanpa Kategori",
      tx.description,
      tx.counterpartyName ?? "-",
      VERIFICATION_STATUS_LABELS[tx.verificationStatus],
      tx.amount,
    ]);
    row.getCell(10).numFmt = RUPIAH_NUM_FMT;
  }

  setWidths(txSheet, [14, 16, 14, 22, 20, 18, 34, 20, 20, 18]);
}

function buildPeriodicWorkbook(
  workbook: ExcelJS.Workbook,
  mosque: MosqueReportHeader,
  report: PeriodicReportData
): void {
  const title =
    report.reportType === "monthly" ? "Laporan Keuangan Bulanan" : "Laporan Keuangan Tahunan";
  const period = `Periode ${report.label} (${formatDate(report.fromDate)} - ${formatDate(report.toDate)})`;

  const summarySheet = workbook.addWorksheet("Ringkasan");
  addSheetHeader(summarySheet, mosque, title, period);
  const kpiHeader = summarySheet.addRow(["Ringkasan", "Nilai"]);
  styleHeaderRow(kpiHeader, 2);
  const kpiRows: Array<[string, number]> = [
    ["Saldo Awal", report.openingBalance],
    ["Total Penerimaan Kas", report.totalIncome],
    ["Total Pengeluaran Kas", report.totalExpense],
    ["Perubahan Bersih", report.netChange],
    ["Saldo Akhir", report.closingBalance],
  ];
  for (const [label, value] of kpiRows) {
    const row = summarySheet.addRow([label, value]);
    row.getCell(2).numFmt = RUPIAH_NUM_FMT;
  }
  addVerificationBlock(summarySheet, report.verification);
  setWidths(summarySheet, [32, 22]);

  const accSheet = workbook.addWorksheet("Per Akun");
  addSheetHeader(accSheet, mosque, `${title} - Per Akun`, period);
  const accHeader = accSheet.addRow([
    "Akun",
    "Jenis",
    "Saldo Awal",
    "Penerimaan",
    "Pengeluaran",
    "Mutasi Bersih",
    "Saldo Akhir",
  ]);
  styleHeaderRow(accHeader, 7);
  for (const acc of report.accounts) {
    const row = accSheet.addRow([
      acc.accountName,
      ACCOUNT_TYPE_LABELS[acc.accountType],
      acc.openingBalance,
      acc.inflows,
      acc.outflows,
      acc.transferNet,
      acc.closingBalance,
    ]);
    formatCurrencyCells(row, [3, 4, 5, 6, 7]);
  }
  setWidths(accSheet, [28, 18, 18, 18, 18, 18, 18]);

  const fundSheet = workbook.addWorksheet("Per Pos Dana");
  addSheetHeader(fundSheet, mosque, `${title} - Per Pos Dana`, period);
  const fundHeader = fundSheet.addRow([
    "Pos Dana",
    "Sifat Dana",
    "Saldo Awal",
    "Penerimaan",
    "Pengeluaran",
    "Mutasi Bersih",
    "Saldo Akhir",
  ]);
  styleHeaderRow(fundHeader, 7);
  for (const fund of report.funds) {
    const row = fundSheet.addRow([
      fund.fundName,
      FUND_RESTRICTION_LABELS[fund.restrictionType],
      fund.openingBalance,
      fund.inflows,
      fund.outflows,
      fund.transferNet,
      fund.closingBalance,
    ]);
    formatCurrencyCells(row, [3, 4, 5, 6, 7]);
  }
  setWidths(fundSheet, [28, 22, 18, 18, 18, 18, 18]);

  const catSheet = workbook.addWorksheet("Per Kategori");
  addSheetHeader(catSheet, mosque, `${title} - Per Kategori`, period);
  const catHeader = catSheet.addRow(["Kategori", "Jenis", "Jumlah Tx", "Total"]);
  styleHeaderRow(catHeader, 4);
  for (const cat of report.categories) {
    const row = catSheet.addRow([
      cat.categoryName,
      cat.type === "INCOME" ? "Penerimaan" : "Pengeluaran",
      cat.count,
      cat.total,
    ]);
    row.getCell(4).numFmt = RUPIAH_NUM_FMT;
  }
  setWidths(catSheet, [30, 16, 14, 20]);
}

function buildIsak35Workbook(
  workbook: ExcelJS.Workbook,
  mosque: MosqueReportHeader,
  report: Isak35ReportData
): void {
  const period = `Periode ${formatDate(report.fromDate)} - ${formatDate(report.toDate)}`;
  const sheet = workbook.addWorksheet("Pos Dana ISAK 35");
  addSheetHeader(sheet, mosque, "Ringkasan Pos Dana (ISAK 35)", period);

  addSectionLabel(sheet, FUND_RESTRICTION_LABELS.UNRESTRICTED);
  appendFundRows(
    sheet,
    report.unrestricted.rows,
    `Subtotal ${FUND_RESTRICTION_LABELS.UNRESTRICTED}`,
    report.unrestricted
  );

  sheet.addRow([]);
  addSectionLabel(sheet, FUND_RESTRICTION_LABELS.RESTRICTED);
  appendFundRows(
    sheet,
    report.restricted.rows,
    `Subtotal ${FUND_RESTRICTION_LABELS.RESTRICTED}`,
    report.restricted
  );

  sheet.addRow([]);
  const totalHeader = sheet.addRow(["Total Gabungan", "Nilai"]);
  styleHeaderRow(totalHeader, 2);
  const openingRow = sheet.addRow(["Total Saldo Awal Gabungan", report.grandTotalOpening]);
  openingRow.getCell(2).numFmt = RUPIAH_NUM_FMT;
  const closingRow = sheet.addRow(["Total Saldo Akhir Gabungan", report.grandTotalClosing]);
  closingRow.getCell(2).numFmt = RUPIAH_NUM_FMT;
  closingRow.font = { bold: true };

  addVerificationBlock(sheet, report.verification);
  setWidths(sheet, [36, 20, 20, 20, 20, 20]);
}

function buildProkerWorkbook(
  workbook: ExcelJS.Workbook,
  mosque: MosqueReportHeader,
  report: ProkerRealizationReportData
): void {
  const sheet = workbook.addWorksheet("Realisasi Proker");
  addSheetHeader(
    sheet,
    mosque,
    "Laporan Realisasi RAB Program Kerja",
    `Periode: ${report.periodLabel}`
  );

  const kpiHeader = sheet.addRow(["Ringkasan", "Nilai"]);
  styleHeaderRow(kpiHeader, 2);
  const kpiRows: Array<[string, number]> = [
    ["Total RAB", report.totalBudget],
    ["Total Realisasi", report.totalRealizedExpense],
    ["Total Penerimaan Tertaut", report.totalLinkedIncome],
  ];
  for (const [label, value] of kpiRows) {
    const row = sheet.addRow([label, value]);
    row.getCell(2).numFmt = RUPIAH_NUM_FMT;
  }

  sheet.addRow([]);
  const header = sheet.addRow([
    "Program",
    "Bidang",
    "Periode",
    "Status",
    "RAB",
    "Realisasi",
    "Penerimaan Tertaut",
    "Sisa",
    "Serapan %",
  ]);
  styleHeaderRow(header, 9);

  for (const item of report.rows) {
    const row = sheet.addRow([
      item.title,
      item.departmentName,
      item.periodName,
      WORK_PROGRAM_STATUS_LABELS[item.status],
      item.budgetAmount,
      item.realizedExpense,
      item.linkedIncome,
      item.remainingBudget,
      item.absorptionPct === null ? "-" : item.absorptionPct / 100,
    ]);
    formatCurrencyCells(row, [5, 6, 7, 8]);
    if (item.absorptionPct !== null) {
      row.getCell(9).numFmt = PERCENT_NUM_FMT;
    }
  }

  setWidths(sheet, [32, 20, 20, 14, 18, 18, 18, 18, 12]);
}

/** Generates a styled multi-sheet Excel (`.xlsx`) workbook for any finance report type. */
export async function generateFinanceReportExcel(
  mosque: MosqueReportHeader,
  report: FinanceReportData
): Promise<Uint8Array> {
  const workbook = new ExcelJS.Workbook();
  workbook.creator = "Idarah";
  workbook.created = new Date();

  switch (report.reportType) {
    case "friday":
      buildFridayWorkbook(workbook, mosque, report);
      break;
    case "monthly":
    case "annual":
      buildPeriodicWorkbook(workbook, mosque, report);
      break;
    case "isak35":
      buildIsak35Workbook(workbook, mosque, report);
      break;
    case "proker":
      buildProkerWorkbook(workbook, mosque, report);
      break;
  }

  const buffer = await workbook.xlsx.writeBuffer();
  return new Uint8Array(buffer);
}
