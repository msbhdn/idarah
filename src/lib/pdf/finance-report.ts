import { jsPDF } from "jspdf";
import autoTable, { type RowInput } from "jspdf-autotable";
import { formatDate, formatRupiah } from "@/lib/format";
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

export interface MosqueReportHeader {
  name: string;
  address: string | null;
  phone: string | null;
  email: string | null;
}

type JsPdfWithTable = jsPDF & {
  lastAutoTable?: { finalY?: number };
};

const MARGIN_X = 14;
const CONTENT_BOTTOM_RESERVE = 18;
const TEXT_DARK: [number, number, number] = [15, 23, 42];
const TEXT_MUTED: [number, number, number] = [100, 116, 139];
const TEXT_DANGER: [number, number, number] = [185, 28, 28];
const RULE_COLOR: [number, number, number] = [203, 213, 225];
const HEAD_FILL: [number, number, number] = [241, 245, 249];
const SUBTOTAL_FILL: [number, number, number] = [226, 232, 240];

const jakartaDateTimeFormatter = new Intl.DateTimeFormat("id-ID", {
  timeZone: "Asia/Jakarta",
  day: "2-digit",
  month: "short",
  year: "numeric",
  hour: "2-digit",
  minute: "2-digit",
});

function formatRp(amount: number): string {
  return formatRupiah(amount).replaceAll("\u00a0", " ");
}

function formatPrintedAt(): string {
  return `${jakartaDateTimeFormatter.format(new Date())} WIB`;
}

function getLastY(doc: JsPdfWithTable, fallbackY: number): number {
  return doc.lastAutoTable?.finalY ?? fallbackY;
}

function ensureSpace(doc: jsPDF, currentY: number, minHeight: number): number {
  const pageHeight = doc.internal.pageSize.getHeight();
  if (currentY + minHeight > pageHeight - CONTENT_BOTTOM_RESERVE) {
    doc.addPage();
    return 18;
  }
  return currentY;
}

function getReportMeta(report: FinanceReportData): { title: string; period: string } {
  switch (report.reportType) {
    case "friday":
      return {
        title: "Laporan Kas Jumat",
        period: `Periode ${formatDate(report.fromDate)} - ${formatDate(report.toDate)} (Jumat: ${formatDate(report.fridayDate)})`,
      };
    case "monthly":
      return {
        title: "Laporan Keuangan Bulanan",
        period: `Periode ${report.label} (${formatDate(report.fromDate)} - ${formatDate(report.toDate)})`,
      };
    case "annual":
      return {
        title: "Laporan Keuangan Tahunan",
        period: `Periode ${report.label} (${formatDate(report.fromDate)} - ${formatDate(report.toDate)})`,
      };
    case "isak35":
      return {
        title: "Ringkasan Pos Dana (ISAK 35)",
        period: `Periode ${formatDate(report.fromDate)} - ${formatDate(report.toDate)}`,
      };
    case "proker":
      return {
        title: "Laporan Realisasi RAB Program Kerja",
        period: `Periode: ${report.periodLabel}`,
      };
  }
}

function drawHeader(doc: jsPDF, mosque: MosqueReportHeader, report: FinanceReportData): number {
  const pageWidth = doc.internal.pageSize.getWidth();
  const maxWidth = pageWidth - MARGIN_X * 2;
  let y = 16;

  doc.setFont("helvetica", "bold");
  doc.setFontSize(14);
  doc.setTextColor(...TEXT_DARK);
  const nameLines = doc.splitTextToSize(mosque.name, maxWidth) as string[];
  doc.text(nameLines, MARGIN_X, y);
  y += nameLines.length * 5.8;

  const contactParts = [mosque.address, mosque.phone, mosque.email]
    .map((part) => part?.trim())
    .filter((part): part is string => Boolean(part));

  if (contactParts.length > 0) {
    doc.setFont("helvetica", "normal");
    doc.setFontSize(9);
    doc.setTextColor(...TEXT_MUTED);
    const contactLines = doc.splitTextToSize(contactParts.join(" | "), maxWidth) as string[];
    doc.text(contactLines, MARGIN_X, y);
    y += contactLines.length * 4.2 + 1;
  }

  doc.setDrawColor(...RULE_COLOR);
  doc.setLineWidth(0.4);
  doc.line(MARGIN_X, y, pageWidth - MARGIN_X, y);
  y += 6.5;

  const meta = getReportMeta(report);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(12);
  doc.setTextColor(...TEXT_DARK);
  doc.text(meta.title, MARGIN_X, y);
  y += 5;

  doc.setFont("helvetica", "normal");
  doc.setFontSize(9);
  doc.setTextColor(...TEXT_MUTED);
  doc.text(meta.period, MARGIN_X, y);
  doc.text(`Dicetak: ${formatPrintedAt()}`, pageWidth - MARGIN_X, y, { align: "right" });

  return y + 6;
}

function drawSectionTitle(doc: jsPDF, y: number, title: string): number {
  const nextY = ensureSpace(doc, y, 16);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(10);
  doc.setTextColor(...TEXT_DARK);
  doc.text(title, MARGIN_X, nextY);
  return nextY + 3;
}

function drawKpiTable(doc: jsPDF, startY: number, items: Array<[string, string]>): number {
  autoTable(doc, {
    startY,
    margin: { left: MARGIN_X, right: MARGIN_X, bottom: CONTENT_BOTTOM_RESERVE },
    theme: "grid",
    head: [["Ringkasan", "Nilai"]],
    body: items,
    headStyles: {
      fillColor: HEAD_FILL,
      textColor: TEXT_DARK,
      fontStyle: "bold",
      fontSize: 8.5,
    },
    styles: {
      font: "helvetica",
      fontSize: 8.5,
      textColor: TEXT_DARK,
      cellPadding: 2.2,
    },
    columnStyles: {
      0: { cellWidth: 95 },
      1: { halign: "right", fontStyle: "bold" },
    },
  });
  return getLastY(doc, startY) + 7;
}

function drawVerificationLine(
  doc: jsPDF,
  startY: number,
  summary: ReportVerificationSummary
): number {
  const y = ensureSpace(doc, startY, 12);
  doc.setFont("helvetica", "normal");
  doc.setFontSize(8.5);
  doc.setTextColor(...TEXT_MUTED);
  const text = `Verifikasi transaksi tercatat: ${summary.verified} terverifikasi, ${summary.unverified} belum diverifikasi, ${summary.needsClarification} perlu klarifikasi (total ${summary.totalPosted} transaksi).`;
  const lines = doc.splitTextToSize(
    text,
    doc.internal.pageSize.getWidth() - MARGIN_X * 2
  ) as string[];
  doc.text(lines, MARGIN_X, y);
  return y + lines.length * 4 + 4;
}

function toFundRowCells(row: FundPeriodRow): RowInput {
  return [
    row.fundName,
    formatRp(row.openingBalance),
    formatRp(row.inflows),
    formatRp(row.outflows),
    formatRp(row.transferNet),
    formatRp(row.closingBalance),
  ];
}

function drawFundGroupTable(
  doc: jsPDF,
  startY: number,
  title: string,
  rows: FundPeriodRow[],
  subtotal: {
    openingBalance: number;
    inflows: number;
    outflows: number;
    transferNet: number;
    closingBalance: number;
  }
): number {
  const tableStartY = drawSectionTitle(doc, startY, title);
  const body: RowInput[] =
    rows.length === 0
      ? [
          [
            {
              content: "Belum ada pos dana pada kelompok ini.",
              colSpan: 6,
              styles: { halign: "center", textColor: TEXT_MUTED, fontStyle: "italic" },
            },
          ],
        ]
      : rows.map(toFundRowCells);

  body.push([
    {
      content: `Subtotal ${title}`,
      styles: { fontStyle: "bold", fillColor: SUBTOTAL_FILL },
    },
    {
      content: formatRp(subtotal.openingBalance),
      styles: { halign: "right", fontStyle: "bold", fillColor: SUBTOTAL_FILL },
    },
    {
      content: formatRp(subtotal.inflows),
      styles: { halign: "right", fontStyle: "bold", fillColor: SUBTOTAL_FILL },
    },
    {
      content: formatRp(subtotal.outflows),
      styles: { halign: "right", fontStyle: "bold", fillColor: SUBTOTAL_FILL },
    },
    {
      content: formatRp(subtotal.transferNet),
      styles: { halign: "right", fontStyle: "bold", fillColor: SUBTOTAL_FILL },
    },
    {
      content: formatRp(subtotal.closingBalance),
      styles: { halign: "right", fontStyle: "bold", fillColor: SUBTOTAL_FILL },
    },
  ]);

  autoTable(doc, {
    startY: tableStartY,
    margin: { left: MARGIN_X, right: MARGIN_X, bottom: CONTENT_BOTTOM_RESERVE },
    theme: "striped",
    head: [["Pos Dana", "Saldo Awal", "Penerimaan", "Pengeluaran", "Mutasi Bersih", "Saldo Akhir"]],
    body,
    headStyles: {
      fillColor: HEAD_FILL,
      textColor: TEXT_DARK,
      fontStyle: "bold",
      fontSize: 8,
    },
    styles: {
      font: "helvetica",
      fontSize: 8,
      textColor: TEXT_DARK,
      cellPadding: 2,
    },
    columnStyles: {
      1: { halign: "right" },
      2: { halign: "right" },
      3: { halign: "right" },
      4: { halign: "right" },
      5: { halign: "right" },
    },
  });

  return getLastY(doc, tableStartY) + 7;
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

function renderFridayReport(doc: jsPDF, startY: number, report: FridayReportData): void {
  let y = drawKpiTable(doc, startY, [
    ["Saldo Awal", formatRp(report.openingBalance)],
    ["Total Penerimaan Kas", formatRp(report.totalIncome)],
    ["Total Pengeluaran Kas", formatRp(report.totalExpense)],
    ["Saldo Akhir", formatRp(report.closingBalance)],
    ["Saldo Akhir Dana Tidak Terikat", formatRp(report.unrestrictedClosing)],
    ["Saldo Akhir Dana Terikat", formatRp(report.restrictedClosing)],
    ["Jumlah Transfer Internal", `${report.totalTransferCount} transaksi`],
  ]);

  const unrestrictedRows = report.funds.filter((f) => f.restrictionType === "UNRESTRICTED");
  const restrictedRows = report.funds.filter((f) => f.restrictionType === "RESTRICTED");

  y = drawFundGroupTable(
    doc,
    y,
    FUND_RESTRICTION_LABELS.UNRESTRICTED,
    unrestrictedRows,
    sumFundRows(unrestrictedRows)
  );
  y = drawFundGroupTable(
    doc,
    y,
    FUND_RESTRICTION_LABELS.RESTRICTED,
    restrictedRows,
    sumFundRows(restrictedRows)
  );

  const txStartY = drawSectionTitle(doc, y, "Rincian Transaksi Penerimaan & Pengeluaran Kas");
  const txBody: RowInput[] =
    report.transactions.length === 0
      ? [
          [
            {
              content: "Tidak ada transaksi penerimaan kas atau pengeluaran kas pada periode ini.",
              colSpan: 7,
              styles: { halign: "center", textColor: TEXT_MUTED, fontStyle: "italic" },
            },
          ],
        ]
      : report.transactions.map((tx) => [
          formatDate(tx.txDate),
          tx.txNumber,
          tx.type === "INCOME" ? "Masuk" : "Keluar",
          tx.fundName,
          tx.categoryName ? `${tx.categoryName} - ${tx.description}` : tx.description,
          VERIFICATION_STATUS_LABELS[tx.verificationStatus],
          formatRp(tx.amount),
        ]);

  autoTable(doc, {
    startY: txStartY,
    margin: { left: MARGIN_X, right: MARGIN_X, bottom: CONTENT_BOTTOM_RESERVE },
    theme: "striped",
    head: [["Tanggal", "No.", "Jenis", "Pos Dana", "Keterangan", "Verifikasi", "Nominal"]],
    body: txBody,
    headStyles: {
      fillColor: HEAD_FILL,
      textColor: TEXT_DARK,
      fontStyle: "bold",
      fontSize: 7.5,
    },
    styles: {
      font: "helvetica",
      fontSize: 7.5,
      textColor: TEXT_DARK,
      cellPadding: 1.8,
      overflow: "linebreak",
    },
    columnStyles: {
      0: { cellWidth: 20 },
      1: { cellWidth: 22 },
      2: { cellWidth: 13 },
      3: { cellWidth: 24 },
      5: { cellWidth: 24 },
      6: { cellWidth: 24, halign: "right" },
    },
  });

  drawVerificationLine(doc, getLastY(doc, txStartY) + 6, report.verification);
}

function renderPeriodicReport(doc: jsPDF, startY: number, report: PeriodicReportData): void {
  let y = drawKpiTable(doc, startY, [
    ["Saldo Awal", formatRp(report.openingBalance)],
    ["Total Penerimaan Kas", formatRp(report.totalIncome)],
    ["Total Pengeluaran Kas", formatRp(report.totalExpense)],
    ["Perubahan Bersih", formatRp(report.netChange)],
    ["Saldo Akhir", formatRp(report.closingBalance)],
  ]);

  const accountStartY = drawSectionTitle(doc, y, "Ringkasan Per Akun");
  const accountBody: RowInput[] =
    report.accounts.length === 0
      ? [
          [
            {
              content: "Belum ada akun keuangan.",
              colSpan: 7,
              styles: { halign: "center", textColor: TEXT_MUTED, fontStyle: "italic" },
            },
          ],
        ]
      : report.accounts.map((acc) => [
          acc.accountName,
          ACCOUNT_TYPE_LABELS[acc.accountType],
          formatRp(acc.openingBalance),
          formatRp(acc.inflows),
          formatRp(acc.outflows),
          formatRp(acc.transferNet),
          formatRp(acc.closingBalance),
        ]);

  autoTable(doc, {
    startY: accountStartY,
    margin: { left: MARGIN_X, right: MARGIN_X, bottom: CONTENT_BOTTOM_RESERVE },
    theme: "striped",
    head: [
      ["Akun", "Jenis", "Saldo Awal", "Penerimaan", "Pengeluaran", "Mutasi Bersih", "Saldo Akhir"],
    ],
    body: accountBody,
    headStyles: {
      fillColor: HEAD_FILL,
      textColor: TEXT_DARK,
      fontStyle: "bold",
      fontSize: 7.5,
    },
    styles: {
      font: "helvetica",
      fontSize: 7.5,
      textColor: TEXT_DARK,
      cellPadding: 1.8,
    },
    columnStyles: {
      2: { halign: "right" },
      3: { halign: "right" },
      4: { halign: "right" },
      5: { halign: "right" },
      6: { halign: "right" },
    },
  });
  y = getLastY(doc, accountStartY) + 7;

  const fundStartY = drawSectionTitle(doc, y, "Ringkasan Per Pos Dana");
  const fundBody: RowInput[] =
    report.funds.length === 0
      ? [
          [
            {
              content: "Belum ada pos dana.",
              colSpan: 7,
              styles: { halign: "center", textColor: TEXT_MUTED, fontStyle: "italic" },
            },
          ],
        ]
      : report.funds.map((fund) => [
          fund.fundName,
          FUND_RESTRICTION_LABELS[fund.restrictionType],
          formatRp(fund.openingBalance),
          formatRp(fund.inflows),
          formatRp(fund.outflows),
          formatRp(fund.transferNet),
          formatRp(fund.closingBalance),
        ]);

  autoTable(doc, {
    startY: fundStartY,
    margin: { left: MARGIN_X, right: MARGIN_X, bottom: CONTENT_BOTTOM_RESERVE },
    theme: "striped",
    head: [
      [
        "Pos Dana",
        "Sifat Dana",
        "Saldo Awal",
        "Penerimaan",
        "Pengeluaran",
        "Mutasi Bersih",
        "Saldo Akhir",
      ],
    ],
    body: fundBody,
    headStyles: {
      fillColor: HEAD_FILL,
      textColor: TEXT_DARK,
      fontStyle: "bold",
      fontSize: 7.5,
    },
    styles: {
      font: "helvetica",
      fontSize: 7.5,
      textColor: TEXT_DARK,
      cellPadding: 1.8,
    },
    columnStyles: {
      2: { halign: "right" },
      3: { halign: "right" },
      4: { halign: "right" },
      5: { halign: "right" },
      6: { halign: "right" },
    },
  });
  y = getLastY(doc, fundStartY) + 7;

  const catStartY = drawSectionTitle(doc, y, "Ringkasan Per Kategori");
  const catBody: RowInput[] =
    report.categories.length === 0
      ? [
          [
            {
              content: "Tidak ada transaksi berkategori pada periode ini.",
              colSpan: 4,
              styles: { halign: "center", textColor: TEXT_MUTED, fontStyle: "italic" },
            },
          ],
        ]
      : report.categories.map((cat) => [
          cat.categoryName,
          cat.type === "INCOME" ? "Penerimaan" : "Pengeluaran",
          String(cat.count),
          formatRp(cat.total),
        ]);

  autoTable(doc, {
    startY: catStartY,
    margin: { left: MARGIN_X, right: MARGIN_X, bottom: CONTENT_BOTTOM_RESERVE },
    theme: "striped",
    head: [["Kategori", "Jenis", "Jumlah Tx", "Total"]],
    body: catBody,
    headStyles: {
      fillColor: HEAD_FILL,
      textColor: TEXT_DARK,
      fontStyle: "bold",
      fontSize: 8,
    },
    styles: {
      font: "helvetica",
      fontSize: 8,
      textColor: TEXT_DARK,
      cellPadding: 2,
    },
    columnStyles: {
      2: { halign: "right", cellWidth: 24 },
      3: { halign: "right", cellWidth: 36 },
    },
  });

  drawVerificationLine(doc, getLastY(doc, catStartY) + 6, report.verification);
}

function renderIsak35Report(doc: jsPDF, startY: number, report: Isak35ReportData): void {
  let y = drawFundGroupTable(
    doc,
    startY,
    FUND_RESTRICTION_LABELS.UNRESTRICTED,
    report.unrestricted.rows,
    report.unrestricted
  );
  y = drawFundGroupTable(
    doc,
    y,
    FUND_RESTRICTION_LABELS.RESTRICTED,
    report.restricted.rows,
    report.restricted
  );

  y = drawSectionTitle(doc, y, "Total Gabungan Seluruh Pos Dana");
  y = drawKpiTable(doc, y, [
    ["Total Saldo Awal Gabungan", formatRp(report.grandTotalOpening)],
    ["Total Saldo Akhir Gabungan", formatRp(report.grandTotalClosing)],
  ]);

  drawVerificationLine(doc, y, report.verification);
}

function renderProkerReport(doc: jsPDF, startY: number, report: ProkerRealizationReportData): void {
  const y = drawKpiTable(doc, startY, [
    ["Total RAB", formatRp(report.totalBudget)],
    ["Total Realisasi", formatRp(report.totalRealizedExpense)],
    ["Total Penerimaan Tertaut", formatRp(report.totalLinkedIncome)],
  ]);

  const tableStartY = drawSectionTitle(doc, y, "Daftar Realisasi Program Kerja");
  const overBudgetRows = new Set<number>();
  const body: RowInput[] =
    report.rows.length === 0
      ? [
          [
            {
              content: "Belum ada program kerja pada filter ini.",
              colSpan: 7,
              styles: { halign: "center", textColor: TEXT_MUTED, fontStyle: "italic" },
            },
          ],
        ]
      : report.rows.map((row, idx) => {
          if (row.isOverBudget) overBudgetRows.add(idx);
          return [
            row.title,
            row.departmentName,
            WORK_PROGRAM_STATUS_LABELS[row.status],
            formatRp(row.budgetAmount),
            formatRp(row.realizedExpense),
            formatRp(row.remainingBudget),
            row.absorptionPct === null ? "-" : `${row.absorptionPct}%`,
          ];
        });

  autoTable(doc, {
    startY: tableStartY,
    margin: { left: MARGIN_X, right: MARGIN_X, bottom: CONTENT_BOTTOM_RESERVE },
    theme: "striped",
    head: [["Program", "Bidang", "Status", "RAB", "Realisasi", "Sisa", "Serapan %"]],
    body,
    headStyles: {
      fillColor: HEAD_FILL,
      textColor: TEXT_DARK,
      fontStyle: "bold",
      fontSize: 7.5,
    },
    styles: {
      font: "helvetica",
      fontSize: 7.5,
      textColor: TEXT_DARK,
      cellPadding: 1.8,
      overflow: "linebreak",
    },
    columnStyles: {
      1: { cellWidth: 24 },
      2: { cellWidth: 20 },
      3: { cellWidth: 24, halign: "right" },
      4: { cellWidth: 24, halign: "right" },
      5: { cellWidth: 24, halign: "right" },
      6: { cellWidth: 16, halign: "right" },
    },
    didParseCell: (data) => {
      if (
        data.section === "body" &&
        overBudgetRows.has(data.row.index) &&
        (data.column.index === 5 || data.column.index === 6)
      ) {
        data.cell.styles.textColor = TEXT_DANGER;
        data.cell.styles.fontStyle = "bold";
      }
    },
  });
}

function drawPageFooters(doc: jsPDF, mosqueName: string): void {
  const totalPages = doc.getNumberOfPages();
  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();

  for (let page = 1; page <= totalPages; page += 1) {
    doc.setPage(page);
    doc.setDrawColor(...RULE_COLOR);
    doc.setLineWidth(0.25);
    doc.line(MARGIN_X, pageHeight - 12, pageWidth - MARGIN_X, pageHeight - 12);

    doc.setFont("helvetica", "normal");
    doc.setFontSize(8);
    doc.setTextColor(...TEXT_MUTED);
    doc.text(mosqueName, MARGIN_X, pageHeight - 7.5);
    doc.text(`Halaman ${page} dari ${totalPages}`, pageWidth - MARGIN_X, pageHeight - 7.5, {
      align: "right",
    });
  }
}

/** Generates a formatted A4 portrait PDF for any finance report type. */
export function generateFinanceReportPdf(
  mosque: MosqueReportHeader,
  report: FinanceReportData
): Uint8Array {
  const doc = new jsPDF({
    orientation: "portrait",
    unit: "mm",
    format: "a4",
  });

  const startY = drawHeader(doc, mosque, report);

  switch (report.reportType) {
    case "friday":
      renderFridayReport(doc, startY, report);
      break;
    case "monthly":
    case "annual":
      renderPeriodicReport(doc, startY, report);
      break;
    case "isak35":
      renderIsak35Report(doc, startY, report);
      break;
    case "proker":
      renderProkerReport(doc, startY, report);
      break;
  }

  drawPageFooters(doc, mosque.name);
  return new Uint8Array(doc.output("arraybuffer"));
}
