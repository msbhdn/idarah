import { useNavigate } from "@tanstack/react-router";
import { Download } from "lucide-react";
import { buttonVariants } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import type { FinanceReportData, FinanceReportType } from "@/types/keuangan";
import { getCurrentJakartaYearMonth, MONTH_LABELS } from "../rules";
import { FridayReportView } from "./FridayReportView";
import { Isak35ReportView } from "./Isak35ReportView";
import { PeriodicReportView } from "./PeriodicReportView";
import { ProkerRealizationView } from "./ProkerRealizationView";

const ISO_DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const ALL_PERIODS = "ALL";

const REPORT_TYPE_LABELS: Record<FinanceReportType, string> = {
  friday: "Laporan Jumat",
  monthly: "Bulanan",
  annual: "Tahunan",
  isak35: "Ringkasan ISAK 35",
  proker: "Realisasi Proker",
};

export interface LaporanSearchParams {
  type?: FinanceReportType;
  fridayDate?: string;
  fromDate?: string;
  toDate?: string;
  year?: number;
  month?: number;
  boardPeriodId?: string;
}

export interface LaporanPeriodOption {
  id: string;
  name: string;
  status: string;
  startDate: string;
  endDate: string;
}

function shiftIsoDate(isoDate: string, deltaDays: number): string {
  const year = Number(isoDate.slice(0, 4));
  const month = Number(isoDate.slice(5, 7));
  const day = Number(isoDate.slice(8, 10));
  return new Date(Date.UTC(year, month - 1, day + deltaDays)).toISOString().slice(0, 10);
}

function buildYearOptions(activeYear?: number): Record<string, string> {
  const currentYear = getCurrentJakartaYearMonth().year;
  const years = new Set<number>();
  for (let y = currentYear + 1; y >= currentYear - 5; y--) {
    years.add(y);
  }
  if (activeYear) years.add(activeYear);
  const sorted = [...years].sort((a, b) => b - a);
  return Object.fromEntries(sorted.map((y) => [String(y), String(y)]));
}

function buildMonthOptions(): Record<string, string> {
  return Object.fromEntries(Object.entries(MONTH_LABELS).map(([k, v]) => [k, v]));
}

export function LaporanPage({
  slug,
  allowedTypes,
  activeType,
  canExport,
  isSummaryOnly,
  isDepartmentScoped,
  periods,
  report,
}: {
  slug?: string;
  allowedTypes: FinanceReportType[];
  activeType: FinanceReportType;
  canExport: boolean;
  isSummaryOnly: boolean;
  isDepartmentScoped: boolean;
  periods: LaporanPeriodOption[];
  report: FinanceReportData;
}) {
  const navigate = useNavigate();

  function updateSearch(next: LaporanSearchParams) {
    if (slug) {
      void navigate({
        to: "/app/$slug/keuangan/laporan",
        params: { slug },
        search: next,
      });
    } else {
      void navigate({
        to: "/app/keuangan/laporan",
        search: next,
      });
    }
  }

  function buildExportUrl(format: "pdf" | "xlsx"): string {
    const params = new URLSearchParams();
    params.set("type", activeType);
    params.set("format", format);
    if (slug) params.set("slug", slug);

    if (report.reportType === "friday") {
      params.set("fridayDate", report.fridayDate);
      params.set("fromDate", report.fromDate);
      params.set("toDate", report.toDate);
    } else if (report.reportType === "monthly") {
      params.set("year", String(report.year));
      if (report.month) params.set("month", String(report.month));
    } else if (report.reportType === "annual") {
      params.set("year", String(report.year));
    } else if (report.reportType === "isak35") {
      params.set("fromDate", report.fromDate);
      params.set("toDate", report.toDate);
    } else if (report.reportType === "proker") {
      if (report.boardPeriodId) params.set("boardPeriodId", report.boardPeriodId);
    }

    return `/api/keuangan/export?${params.toString()}`;
  }

  const monthItems = buildMonthOptions();
  const yearItems = buildYearOptions(
    report.reportType === "monthly" || report.reportType === "annual" ? report.year : undefined
  );
  const periodItems: Record<string, string> = {
    [ALL_PERIODS]: "Semua Periode",
    ...Object.fromEntries(periods.map((p) => [p.id, p.name])),
  };
  const reportTypeItems: Record<string, string> = Object.fromEntries(
    allowedTypes.map((type) => [type, REPORT_TYPE_LABELS[type]])
  );

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-center sm:justify-between">
        <div className="w-full sm:w-56 lg:hidden">
          <Select
            items={reportTypeItems}
            value={activeType}
            onValueChange={(v) => {
              if (v) updateSearch({ type: v as FinanceReportType });
            }}
          >
            <SelectTrigger className="w-full" aria-label="Jenis Laporan Keuangan">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectGroup>
                {allowedTypes.map((type) => (
                  <SelectItem key={type} value={type}>
                    <span className="max-w-full whitespace-normal">{REPORT_TYPE_LABELS[type]}</span>
                  </SelectItem>
                ))}
              </SelectGroup>
            </SelectContent>
          </Select>
        </div>

        <div className="hidden lg:block">
          <Tabs
            value={activeType}
            onValueChange={(v) => {
              if (v) updateSearch({ type: v as FinanceReportType });
            }}
          >
            <TabsList aria-label="Jenis Laporan Keuangan">
              {allowedTypes.map((type) => (
                <TabsTrigger key={type} value={type}>
                  {REPORT_TYPE_LABELS[type]}
                </TabsTrigger>
              ))}
            </TabsList>
          </Tabs>
        </div>

        {canExport && (
          <div className="flex flex-wrap items-center gap-2">
            <a
              href={buildExportUrl("pdf")}
              className={buttonVariants({ variant: "outline", size: "sm" })}
            >
              <Download data-icon="inline-start" />
              <span>Unduh PDF</span>
            </a>
            <a
              href={buildExportUrl("xlsx")}
              className={buttonVariants({ variant: "outline", size: "sm" })}
            >
              <Download data-icon="inline-start" />
              <span>Unduh Excel</span>
            </a>
          </div>
        )}
      </div>

      <Card>
        <CardContent>
          {report.reportType === "friday" && (
            <div className="grid gap-4 sm:grid-cols-3">
              <div className="space-y-1.5">
                <Label htmlFor="laporan-friday-date">Tanggal Jumat</Label>
                <Input
                  id="laporan-friday-date"
                  type="date"
                  className="appearance-none max-w-full"
                  value={report.fridayDate}
                  onChange={(e) => {
                    const val = e.target.value;
                    if (!ISO_DATE_RE.test(val)) return;
                    updateSearch({
                      type: "friday",
                      fridayDate: val,
                      fromDate: shiftIsoDate(val, -7),
                      toDate: shiftIsoDate(val, -1),
                    });
                  }}
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="laporan-friday-from">Dari Tanggal</Label>
                <Input
                  id="laporan-friday-from"
                  type="date"
                  className="appearance-none max-w-full"
                  value={report.fromDate}
                  max={report.toDate}
                  onChange={(e) => {
                    const val = e.target.value;
                    if (!ISO_DATE_RE.test(val) || val > report.toDate) return;
                    updateSearch({
                      type: "friday",
                      fridayDate: report.fridayDate,
                      fromDate: val,
                      toDate: report.toDate,
                    });
                  }}
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="laporan-friday-to">Sampai Tanggal</Label>
                <Input
                  id="laporan-friday-to"
                  type="date"
                  className="appearance-none max-w-full"
                  value={report.toDate}
                  min={report.fromDate}
                  onChange={(e) => {
                    const val = e.target.value;
                    if (!ISO_DATE_RE.test(val) || val < report.fromDate) return;
                    updateSearch({
                      type: "friday",
                      fridayDate: report.fridayDate,
                      fromDate: report.fromDate,
                      toDate: val,
                    });
                  }}
                />
              </div>
            </div>
          )}

          {report.reportType === "monthly" && (
            <div className="flex flex-wrap gap-4">
              <div className="space-y-1.5">
                <Label htmlFor="laporan-monthly-month">Bulan</Label>
                <Select
                  value={String(report.month ?? getCurrentJakartaYearMonth().month)}
                  items={monthItems}
                  onValueChange={(value) => {
                    if (!value) return;
                    updateSearch({
                      type: "monthly",
                      year: report.year,
                      month: Number(value),
                    });
                  }}
                >
                  <SelectTrigger id="laporan-monthly-month" className="w-44">
                    <SelectValue placeholder="Pilih Bulan" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectGroup>
                      {Object.entries(monthItems).map(([value, label]) => (
                        <SelectItem key={value} value={value}>
                          <span className="max-w-full whitespace-normal">{label}</span>
                        </SelectItem>
                      ))}
                    </SelectGroup>
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="laporan-monthly-year">Tahun</Label>
                <Select
                  value={String(report.year)}
                  items={yearItems}
                  onValueChange={(value) => {
                    if (!value) return;
                    updateSearch({
                      type: "monthly",
                      year: Number(value),
                      month: report.month ?? getCurrentJakartaYearMonth().month,
                    });
                  }}
                >
                  <SelectTrigger id="laporan-monthly-year" className="w-32">
                    <SelectValue placeholder="Pilih Tahun" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectGroup>
                      {Object.entries(yearItems).map(([value, label]) => (
                        <SelectItem key={value} value={value}>
                          <span className="max-w-full whitespace-normal">{label}</span>
                        </SelectItem>
                      ))}
                    </SelectGroup>
                  </SelectContent>
                </Select>
              </div>
            </div>
          )}

          {report.reportType === "annual" && (
            <div className="space-y-1.5">
              <Label htmlFor="laporan-annual-year">Tahun</Label>
              <Select
                value={String(report.year)}
                items={yearItems}
                onValueChange={(value) => {
                  if (!value) return;
                  updateSearch({ type: "annual", year: Number(value) });
                }}
              >
                <SelectTrigger id="laporan-annual-year" className="w-36">
                  <SelectValue placeholder="Pilih Tahun" />
                </SelectTrigger>
                <SelectContent>
                  <SelectGroup>
                    {Object.entries(yearItems).map(([value, label]) => (
                      <SelectItem key={value} value={value}>
                        <span className="max-w-full whitespace-normal">{label}</span>
                      </SelectItem>
                    ))}
                  </SelectGroup>
                </SelectContent>
              </Select>
            </div>
          )}

          {report.reportType === "isak35" && (
            <div className="grid gap-4 sm:max-w-md sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="laporan-isak-from">Dari Tanggal</Label>
                <Input
                  id="laporan-isak-from"
                  type="date"
                  className="appearance-none max-w-full"
                  value={report.fromDate}
                  max={report.toDate}
                  onChange={(e) => {
                    const val = e.target.value;
                    if (!ISO_DATE_RE.test(val) || val > report.toDate) return;
                    updateSearch({
                      type: "isak35",
                      fromDate: val,
                      toDate: report.toDate,
                    });
                  }}
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="laporan-isak-to">Sampai Tanggal</Label>
                <Input
                  id="laporan-isak-to"
                  type="date"
                  className="appearance-none max-w-full"
                  value={report.toDate}
                  min={report.fromDate}
                  onChange={(e) => {
                    const val = e.target.value;
                    if (!ISO_DATE_RE.test(val) || val < report.fromDate) return;
                    updateSearch({
                      type: "isak35",
                      fromDate: report.fromDate,
                      toDate: val,
                    });
                  }}
                />
              </div>
            </div>
          )}

          {report.reportType === "proker" && (
            <div className="space-y-1.5">
              <Label htmlFor="laporan-proker-period">Periode Kepengurusan</Label>
              <Select
                value={report.boardPeriodId ?? ALL_PERIODS}
                items={periodItems}
                onValueChange={(value) => {
                  if (!value || value === ALL_PERIODS) {
                    updateSearch({ type: "proker" });
                    return;
                  }
                  updateSearch({ type: "proker", boardPeriodId: value });
                }}
              >
                <SelectTrigger id="laporan-proker-period" className="w-full sm:w-72">
                  <SelectValue placeholder="Pilih Periode" />
                </SelectTrigger>
                <SelectContent>
                  <SelectGroup>
                    {Object.entries(periodItems).map(([value, label]) => (
                      <SelectItem key={value} value={value}>
                        <span className="max-w-full whitespace-normal">{label}</span>
                      </SelectItem>
                    ))}
                  </SelectGroup>
                </SelectContent>
              </Select>
            </div>
          )}
        </CardContent>
      </Card>

      {report.reportType === "friday" && (
        <FridayReportView report={report} isSummaryOnly={isSummaryOnly} />
      )}
      {report.reportType === "monthly" && <PeriodicReportView report={report} />}
      {report.reportType === "annual" && <PeriodicReportView report={report} />}
      {report.reportType === "isak35" && <Isak35ReportView report={report} />}
      {report.reportType === "proker" && (
        <ProkerRealizationView report={report} isDepartmentScoped={isDepartmentScoped} />
      )}
    </div>
  );
}
