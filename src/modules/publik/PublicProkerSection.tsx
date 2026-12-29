import { ClipboardList } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { formatDate, formatRupiah } from "@/lib/format";
import { WORK_PROGRAM_STATUS_LABELS } from "@/modules/kelembagaan/rules";
import type { PublicWorkProgramItem } from "./server";

export function PublicProkerSection({ workPrograms }: { workPrograms: PublicWorkProgramItem[] }) {
  return (
    <section id="proker" className="border-t border-border py-14 sm:py-20">
      <div className="mx-auto w-full max-w-6xl px-4 sm:px-6 lg:px-8">
        <div className="grid gap-8 lg:grid-cols-[0.82fr_1.18fr] lg:gap-12">
          <div className="space-y-3">
            <div className="flex items-center gap-1.5 text-xs font-medium text-primary dark:text-secondary">
              <ClipboardList className="size-3.5" aria-hidden="true" />
              <span>Program Kerja</span>
            </div>
            <h2 className="text-2xl sm:text-3xl font-bold tracking-tight">Program Kerja</h2>
            <p className="text-sm leading-relaxed text-muted-foreground">
              Rencana dan capaian kegiatan publik masjid yang telah disetujui.
            </p>
            {workPrograms.length > 0 && (
              <p className="text-xs font-medium text-muted-foreground tabular-nums">
                {workPrograms.length} program publik
              </p>
            )}
          </div>

          <div>
            {workPrograms.length === 0 ? (
              <p className="border-y border-border py-6 text-sm text-muted-foreground">
                Belum ada program kerja publik yang aktif.
              </p>
            ) : (
              <div className="divide-y divide-border border-y border-border">
                {workPrograms.map((program) => {
                  const pct = Math.max(0, Math.min(100, program.progressPct));
                  const showBudget =
                    program.budgetAmount !== null && program.realizedAmount !== null;

                  return (
                    <article key={program.id} className="py-6 first:pt-2 last:pb-2 space-y-3">
                      <div className="flex items-start justify-between gap-3">
                        <div className="min-w-0 space-y-1">
                          <h3 className="text-base font-semibold leading-snug tracking-tight">
                            {program.title}
                          </h3>
                          <p className="text-xs text-muted-foreground">
                            {[
                              program.departmentName,
                              program.startDate ? formatDate(program.startDate) : null,
                            ]
                              .filter(Boolean)
                              .join(" · ") || "Program Masjid"}
                          </p>
                        </div>
                        <Badge
                          variant={program.status === "COMPLETED" ? "default" : "secondary"}
                          className="rounded-full shrink-0"
                        >
                          {WORK_PROGRAM_STATUS_LABELS[program.status]}
                        </Badge>
                      </div>

                      {program.targetOutput && (
                        <p className="text-sm text-muted-foreground">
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
                        <div className="grid grid-cols-2 gap-4 rounded-xl border border-border bg-muted/30 px-4 py-3 text-xs">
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
                    </article>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}
