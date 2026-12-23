import { createFileRoute, redirect } from "@tanstack/react-router";
import { z } from "zod";
import { hasPermission } from "@/lib/rbac";
import { LaporanPage } from "@/modules/keuangan/laporan/LaporanPage";
import { getFinanceReportDataFn } from "@/modules/keuangan/server";

const isoDateParamSchema = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/)
  .optional()
  .catch(undefined);

const laporanSearchSchema = z.object({
  type: z.enum(["friday", "monthly", "annual", "isak35", "proker"]).optional().catch(undefined),
  fridayDate: isoDateParamSchema,
  fromDate: isoDateParamSchema,
  toDate: isoDateParamSchema,
  year: z.coerce.number().int().min(2000).max(2100).optional().catch(undefined),
  month: z.coerce.number().int().min(1).max(12).optional().catch(undefined),
  boardPeriodId: z.uuid().optional().catch(undefined),
});

export const Route = createFileRoute("/app/keuangan/laporan")({
  validateSearch: laporanSearchSchema,
  beforeLoad: ({ context }) => {
    const role = context.active.role;
    if (
      !hasPermission(role, "finance_report:read") &&
      !hasPermission(role, "finance_report:read_summary") &&
      !hasPermission(role, "finance_report:read_own_program")
    ) {
      throw redirect({ to: "/app" });
    }
  },
  loaderDeps: ({ search }) => search,
  loader: async ({ deps }) => getFinanceReportDataFn({ data: deps }),
  component: SelfHostLaporanRoute,
});

function SelfHostLaporanRoute() {
  const data = Route.useLoaderData();
  return (
    <LaporanPage
      allowedTypes={data.allowedTypes}
      activeType={data.activeType}
      canExport={data.canExport}
      isSummaryOnly={data.isSummaryOnly}
      isDepartmentScoped={data.isDepartmentScoped}
      periods={data.periods}
      report={data.report}
    />
  );
}
