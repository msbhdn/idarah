import { Users } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import type { PublicMosquePageData } from "./server";

export function PublicCommitteeSection({
  activePeriod,
  committee,
}: {
  activePeriod: PublicMosquePageData["activePeriod"];
  committee: PublicMosquePageData["committee"];
}) {
  return (
    <section id="pengurus" className="border-t border-border py-14 sm:py-20">
      <div className="mx-auto w-full max-w-6xl px-4 sm:px-6 lg:px-8">
        <div className="grid gap-8 lg:grid-cols-[0.82fr_1.18fr] lg:gap-12">
          <div className="space-y-3">
            <div className="flex items-center gap-1.5 text-xs font-medium text-primary dark:text-secondary">
              <Users className="size-3.5" aria-hidden="true" />
              <span>Kepengurusan</span>
            </div>
            <h2 className="text-2xl sm:text-3xl font-bold tracking-tight">
              Struktur Pengurus Aktif
            </h2>
            <p className="text-sm leading-relaxed text-muted-foreground">
              Susunan pengurus DKM yang amanah menjalankan program dan pelayanan masjid.
            </p>
            {activePeriod && (
              <Badge
                variant="outline"
                className="rounded-full w-fit border-secondary/60 bg-secondary/15 text-foreground"
              >
                {activePeriod.name}
              </Badge>
            )}
          </div>

          <div>
            {!activePeriod || committee.length === 0 ? (
              <p className="border-y border-border py-6 text-sm text-muted-foreground">
                Susunan pengurus periode aktif belum dipublikasikan.
              </p>
            ) : (
              <div className="divide-y divide-border border-y border-border">
                {committee.map((person) => (
                  <div
                    key={person.id}
                    className="flex flex-col gap-2 py-4 sm:flex-row sm:items-center sm:justify-between"
                  >
                    <div className="min-w-0 space-y-0.5">
                      <p className="font-semibold tracking-tight">{person.fullName}</p>
                      <p className="text-sm text-muted-foreground">{person.positionTitle}</p>
                    </div>
                    {person.departmentName && (
                      <Badge variant="secondary" className="rounded-full w-fit shrink-0 text-xs">
                        {person.departmentName}
                      </Badge>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}
