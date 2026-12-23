import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod";
import { getDb } from "@/db/index";
import { generateFinanceReportExcel } from "@/lib/excel/finance-report";
import { generateFinanceReportPdf, type MosqueReportHeader } from "@/lib/pdf/finance-report";
import { HttpError, requireMosqueAccess } from "@/lib/tenant";
import {
  buildFridayReport,
  buildFundSummaryReport,
  buildPeriodicReport,
  buildProkerRealizationReport,
  getDefaultFridayRange,
  getMonthRange,
  getRangeForFriday,
  getYearRange,
} from "@/modules/keuangan/reports";
import { getCurrentJakartaYearMonth } from "@/modules/keuangan/rules";
import type { FinanceReportData } from "@/types/keuangan";

const isoDateSchema = z.iso.date("Format tanggal harus YYYY-MM-DD.");

const exportQuerySchema = z.object({
  type: z.enum(["friday", "monthly", "annual", "isak35", "proker"]),
  format: z.enum(["pdf", "xlsx"]),
  slug: z.string().trim().min(1).optional(),
  fromDate: isoDateSchema.optional(),
  toDate: isoDateSchema.optional(),
  fridayDate: isoDateSchema.optional(),
  year: z.coerce.number().int().min(2000).max(2100).optional(),
  month: z.coerce.number().int().min(1).max(12).optional(),
  boardPeriodId: z.uuid().optional(),
});

function readOptionalParam(url: URL, key: string): string | undefined {
  const value = url.searchParams.get(key)?.trim();
  return value ? value : undefined;
}

function sanitizeFilename(name: string): string {
  return name.replace(/[^a-zA-Z0-9._-]/g, "_").slice(0, 180) || "laporan";
}

function jsonError(status: number, error: string, code?: string): Response {
  return new Response(JSON.stringify(code ? { error, code } : { error }), {
    status,
    headers: {
      "Content-Type": "application/json",
      "Cache-Control": "private, no-store",
    },
  });
}

export const Route = createFileRoute("/api/keuangan/export")({
  server: {
    handlers: {
      GET: async ({ request }: { request: Request }) => {
        const url = new URL(request.url);
        const parsed = exportQuerySchema.safeParse({
          type: readOptionalParam(url, "type"),
          format: readOptionalParam(url, "format"),
          slug: readOptionalParam(url, "slug"),
          fromDate: readOptionalParam(url, "fromDate"),
          toDate: readOptionalParam(url, "toDate"),
          fridayDate: readOptionalParam(url, "fridayDate"),
          year: readOptionalParam(url, "year"),
          month: readOptionalParam(url, "month"),
          boardPeriodId: readOptionalParam(url, "boardPeriodId"),
        });

        if (!parsed.success) {
          const message = parsed.error.issues[0]?.message ?? "Parameter ekspor tidak valid.";
          return jsonError(400, message, "INVALID_PARAMS");
        }

        const params = parsed.data;

        let access: Awaited<ReturnType<typeof requireMosqueAccess>>;
        try {
          access = await requireMosqueAccess(
            request.headers,
            { slug: params.slug },
            "finance_report:export"
          );
        } catch (err) {
          if (err instanceof HttpError) {
            return jsonError(err.status, err.message, err.code);
          }
          return jsonError(403, "Akses ditolak.", "FORBIDDEN");
        }

        if (Boolean(params.fromDate) !== Boolean(params.toDate)) {
          return jsonError(
            400,
            "Parameter fromDate dan toDate harus diisi bersamaan.",
            "INVALID_RANGE"
          );
        }
        if (params.fromDate && params.toDate && params.fromDate > params.toDate) {
          return jsonError(
            400,
            "Tanggal mulai tidak boleh melebihi tanggal selesai.",
            "INVALID_RANGE"
          );
        }
        if (params.type === "isak35" && params.month !== undefined && params.year === undefined) {
          return jsonError(400, "Parameter bulan wajib disertai tahun.", "INVALID_PARAMS");
        }

        const db = getDb();
        const current = getCurrentJakartaYearMonth();
        const mosqueHeader: MosqueReportHeader = {
          name: access.mosque.name,
          address: access.mosque.address,
          phone: access.mosque.phone,
          email: access.mosque.email,
        };

        try {
          let report: FinanceReportData;
          let periodTag: string;

          switch (params.type) {
            case "friday": {
              let fromDate: string;
              let toDate: string;
              let fridayDate: string | undefined;

              if (params.fromDate && params.toDate) {
                fromDate = params.fromDate;
                toDate = params.toDate;
                fridayDate = params.fridayDate;
              } else if (params.fridayDate) {
                ({ fromDate, toDate, fridayDate } = getRangeForFriday(params.fridayDate));
              } else {
                ({ fromDate, toDate, fridayDate } = getDefaultFridayRange());
              }

              report = await buildFridayReport(db, access.mosque.id, fromDate, toDate, fridayDate);
              periodTag = fridayDate ?? `${fromDate}_${toDate}`;
              break;
            }
            case "monthly": {
              const year = params.year ?? current.year;
              const month = params.month ?? current.month;
              report = await buildPeriodicReport(db, access.mosque.id, "monthly", year, month);
              periodTag = `${year}-${String(month).padStart(2, "0")}`;
              break;
            }
            case "annual": {
              const year = params.year ?? current.year;
              report = await buildPeriodicReport(db, access.mosque.id, "annual", year);
              periodTag = String(year);
              break;
            }
            case "isak35": {
              let fromDate: string;
              let toDate: string;

              if (params.fromDate && params.toDate) {
                fromDate = params.fromDate;
                toDate = params.toDate;
              } else if (params.year && params.month) {
                ({ fromDate, toDate } = getMonthRange(params.year, params.month));
              } else if (params.year) {
                ({ fromDate, toDate } = getYearRange(params.year));
              } else {
                ({ fromDate, toDate } = getYearRange(current.year));
              }

              report = await buildFundSummaryReport(db, access.mosque.id, fromDate, toDate);
              periodTag = `${fromDate}_${toDate}`;
              break;
            }
            case "proker": {
              report = await buildProkerRealizationReport(db, access.mosque.id, {
                boardPeriodId: params.boardPeriodId ?? null,
              });
              periodTag = params.boardPeriodId ? params.boardPeriodId.slice(0, 8) : "semua";
              break;
            }
          }

          const bytes =
            params.format === "pdf"
              ? generateFinanceReportPdf(mosqueHeader, report)
              : await generateFinanceReportExcel(mosqueHeader, report);

          const contentType =
            params.format === "pdf"
              ? "application/pdf"
              : "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet";
          const filename = sanitizeFilename(`laporan-${params.type}-${periodTag}.${params.format}`);

          return new Response(new Blob([bytes as BlobPart], { type: contentType }), {
            status: 200,
            headers: {
              "Content-Type": contentType,
              "Content-Disposition": `attachment; filename="${filename}"`,
              "X-Content-Type-Options": "nosniff",
              "Cache-Control": "private, no-store",
            },
          });
        } catch (err) {
          console.error("Gagal mengekspor laporan keuangan:", err);
          return jsonError(500, "Gagal menyusun laporan.", "INTERNAL_ERROR");
        }
      },
    },
  },
});
