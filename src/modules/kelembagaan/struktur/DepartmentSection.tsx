import { Pencil, Plus } from "lucide-react";
import { HeadingSmall } from "@/components/heading-small";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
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
    <section className="flex flex-col gap-6">
      <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
        <HeadingSmall
          title="Bidang / Seksi & Tupoksi"
          description="Daftar bidang organisasi beserta tugas pokok dan fungsi tertulisnya"
        />
        {canEdit && (
          <Button onClick={onCreate}>
            <Plus data-icon="inline-start" />
            <span>Tambah Bidang</span>
          </Button>
        )}
      </div>

      {departments.length === 0 ? (
        <div className="grid gap-0.5 rounded-xl border px-8 py-5 text-center shadow-xs">
          <p className="text-sm">Belum ada bidang organisasi.</p>
          <p className="text-xs text-muted-foreground">
            Contoh: Idarah, Imarah, Riayah, Sosial &amp; ZISWAF, Remaja Masjid.
          </p>
        </div>
      ) : (
        <div className="grid gap-3 md:grid-cols-2 lg:grid-cols-3">
          {departments.map((d) => (
            <div key={d.id} className="flex flex-col gap-2 rounded-xl border bg-card p-4 shadow-xs">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <div className="flex flex-wrap items-center gap-2">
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
                    variant="outline"
                    size="xs"
                    aria-label={`Edit bidang ${d.name}`}
                    onClick={() => onEdit(d)}
                  >
                    <Pencil data-icon="inline-start" />
                    <span>Edit</span>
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
    </section>
  );
}
