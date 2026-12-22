import { Pencil, Plus } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import type { DepartmentItem } from "@/types/kelembagaan";

export function DepartmentSection({
  departments,
  canEdit,
  onCreate,
  onEdit,
}: {
  departments: DepartmentItem[];
  canEdit: boolean;
  onCreate: () => void;
  onEdit: (dept: DepartmentItem) => void;
}) {
  return (
    <Card>
      <CardHeader className="flex flex-row items-start justify-between gap-4">
        <div>
          <CardTitle>Bidang / Seksi &amp; Tupoksi</CardTitle>
          <CardDescription>
            Daftar bidang organisasi beserta tugas pokok dan fungsi tertulisnya.
          </CardDescription>
        </div>
        {canEdit && (
          <Button size="sm" onClick={onCreate}>
            <Plus data-icon="inline-start" />
            <span>Tambah Bidang</span>
          </Button>
        )}
      </CardHeader>
      <CardContent>
        {departments.length === 0 ? (
          <p className="text-sm text-muted-foreground">
            Belum ada bidang. Contoh: Idarah, Imarah, Riayah, Sosial &amp; ZISWAF, Remaja Masjid.
          </p>
        ) : (
          <div className="grid gap-3 md:grid-cols-2">
            {departments.map((d) => (
              <div key={d.id} className="flex flex-col gap-2 rounded-lg border bg-card p-4">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="text-sm font-semibold">{d.name}</span>
                      {d.code && (
                        <Badge variant="outline" className="text-[10px]">
                          {d.code}
                        </Badge>
                      )}
                      {!d.isActive && <Badge variant="destructive">Nonaktif</Badge>}
                    </div>
                    {d.description && (
                      <p className="mt-1 text-xs text-muted-foreground">{d.description}</p>
                    )}
                  </div>
                  {canEdit && (
                    <Button
                      variant="ghost"
                      size="icon-sm"
                      aria-label={`Edit bidang ${d.name}`}
                      onClick={() => onEdit(d)}
                    >
                      <Pencil />
                    </Button>
                  )}
                </div>
                {d.tupoksi && (
                  <div className="rounded-md bg-muted/40 p-2.5 text-xs whitespace-pre-line">
                    <div className="mb-1 font-medium text-muted-foreground">Tupoksi</div>
                    {d.tupoksi}
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </CardContent>
    </Card>
  );
}
