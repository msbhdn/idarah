import { Users } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import type { PublicMosquePageData } from "./server";

export function PublicCommitteeSection({
  activePeriod,
  committee,
}: {
  activePeriod: PublicMosquePageData["activePeriod"];
  committee: PublicMosquePageData["committee"];
}) {
  return (
    <section className="space-y-4">
      <div className="flex flex-col gap-1 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-2">
          <Users className="size-5 text-primary" />
          <h2 className="text-xl font-semibold tracking-tight">Struktur Pengurus Aktif</h2>
        </div>
        {activePeriod && (
          <Badge variant="outline" className="w-fit">
            {activePeriod.name}
          </Badge>
        )}
      </div>

      {!activePeriod || committee.length === 0 ? (
        <Card>
          <CardContent className="py-6 text-sm text-muted-foreground">
            Susunan pengurus periode aktif belum dipublikasikan.
          </CardContent>
        </Card>
      ) : (
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {committee.map((person) => (
            <Card key={person.id}>
              <CardHeader className="p-4 space-y-1">
                <CardTitle className="text-base">{person.fullName}</CardTitle>
                <CardDescription className="text-foreground/80">
                  {person.positionTitle}
                </CardDescription>
                {person.departmentName && (
                  <Badge variant="secondary" className="w-fit mt-1 text-xs">
                    {person.departmentName}
                  </Badge>
                )}
              </CardHeader>
            </Card>
          ))}
        </div>
      )}
    </section>
  );
}
