import { ClipboardList } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { formatDate, formatRupiah } from "@/lib/format";
import { WORK_PROGRAM_STATUS_LABELS } from "@/modules/kelembagaan/rules";
import type { PublicWorkProgramItem } from "./server";

export function PublicProkerSection({ workPrograms }: { workPrograms: PublicWorkProgramItem[] }) {
  return (
    <section className="space-y-4">
      <div className="flex items-center gap-2">
        <ClipboardList className="size-5 text-primary" />
        <h2 className="text-xl font-semibold tracking-tight">Program Kerja</h2>
      </div>

      {workPrograms.length === 0 ? (
        <Card>
          <CardContent className="py-6 text-sm text-muted-foreground">
            Belum ada program kerja publik yang aktif.
          </CardContent>
        </Card>
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {workPrograms.map((program) => {
            const pct = Math.max(0, Math.min(100, program.progressPct));
            const showBudget = program.budgetAmount !== null && program.realizedAmount !== null;

            return (
              <Card key={program.id}>
                <CardHeader className="pb-3">
                  <div className="flex items-start justify-between gap-2">
                    <CardTitle className="text-base leading-snug">{program.title}</CardTitle>
                    <Badge
                      variant={program.status === "COMPLETED" ? "default" : "secondary"}
                      className="shrink-0"
                    >
                      {WORK_PROGRAM_STATUS_LABELS[program.status]}
                    </Badge>
                  </div>
                  <CardDescription>
                    {[
                      program.departmentName,
                      program.startDate ? formatDate(program.startDate) : null,
                    ]
                      .filter(Boolean)
                      .join(" · ") || "Program Masjid"}
                  </CardDescription>
                </CardHeader>
                <CardContent className="space-y-3 text-sm">
                  {program.targetOutput && (
                    <p className="text-muted-foreground">
                      <span className="font-medium text-foreground">Target Output:</span>{" "}
                      {program.targetOutput}
                    </p>
                  )}

                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between text-xs">
                      <span className="text-muted-foreground">Progres Pelaksanaan</span>
                      <span className="font-medium tabular-nums">{pct}%</span>
                    </div>
                    <div
                      role="progressbar"
                      aria-valuenow={pct}
                      aria-valuemin={0}
                      aria-valuemax={100}
                      aria-label={`Progres ${program.title}`}
                      className="h-2 w-full overflow-hidden rounded-full bg-muted"
                    >
                      <div
                        className="h-full rounded-full bg-primary transition-all"
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                  </div>

                  {showBudget && (
                    <div className="grid grid-cols-2 gap-2 rounded-md border bg-muted/30 p-2.5 text-xs">
                      <div>
                        <p className="text-muted-foreground">Anggaran (RAB)</p>
                        <p className="font-semibold tabular-nums">
                          {formatRupiah(program.budgetAmount ?? 0)}
                        </p>
                      </div>
                      <div>
                        <p className="text-muted-foreground">Realisasi</p>
                        <p className="font-semibold tabular-nums">
                          {formatRupiah(program.realizedAmount ?? 0)}
                        </p>
                      </div>
                    </div>
                  )}
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}
    </section>
  );
}
