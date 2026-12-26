import { Building2, Globe, ShieldCheck } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import type { MosqueRole } from "@/db/schema/core";
import { ROLE_LABELS } from "@/lib/rbac";
import { cn } from "@/lib/utils";

const ROLE_SUMMARIES: ReadonlyArray<{ role: MosqueRole; description: string }> = [
  {
    role: "ADMIN_KETUA",
    description: "Pengaturan masjid, manajemen pengurus, periode & persetujuan Proker.",
  },
  {
    role: "SEKRETARIS",
    description: "Struktur & tupoksi, dokumen legalitas, arsip surat & jamaah.",
  },
  {
    role: "BENDAHARA",
    description: "Akun kas, pos dana ISAK 35, pencatatan transaksi & tutup buku.",
  },
  {
    role: "KOORDINATOR_BIDANG",
    description: "Draf & progres program kerja terbatas pada bidangnya.",
  },
  {
    role: "PENGAWAS",
    description: "Verifikasi transaksi, audit log sistem, evaluasi & temuan.",
  },
];

/** Right-column editorial showcase for the login screen highlighting RBAC separation of duties. */
export function LoginShowcasePanel() {
  return (
    <div className="mx-auto w-full max-w-lg space-y-6">
      <div className="space-y-4">
        <div className="inline-flex items-center gap-2 rounded-full border border-secondary/60 bg-secondary/20 px-3 py-1 text-xs font-medium text-foreground shadow-xs">
          <span className="size-1.5 rounded-full bg-secondary" aria-hidden="true" />
          Tata Kelola Amanah · 5 Peran DKM
        </div>
        <h2 className="text-3xl font-bold tracking-tight leading-tight text-balance xl:text-4xl">
          Akses terukur sesuai <span className="text-primary">wewenang pengurus.</span>
        </h2>
        <p className="text-sm leading-relaxed text-muted-foreground">
          Pencatatan, persetujuan, dan verifikasi dipisahkan per peran agar setiap aktivitas
          administrasi dan keuangan masjid dapat dipertanggungjawabkan dengan jelas.
        </p>
      </div>

      <div className="overflow-hidden rounded-2xl border border-border bg-card shadow-sm">
        <ul className="divide-y divide-border">
          {ROLE_SUMMARIES.map(({ role, description }) => (
            <li key={role} className="px-5 py-3.5">
              <p className="text-sm font-semibold text-foreground">{ROLE_LABELS[role]}</p>
              <p className="mt-0.5 text-xs leading-relaxed text-muted-foreground">{description}</p>
            </li>
          ))}
        </ul>
      </div>

      <p className="flex items-start gap-2 text-xs leading-relaxed text-muted-foreground">
        <ShieldCheck
          className="mt-0.5 size-4 shrink-0 text-primary dark:text-secondary"
          aria-hidden="true"
        />
        <span>
          Data jamaah &amp; audit internal selalu terlindungi dan tidak pernah dipublikasikan.
        </span>
      </p>
    </div>
  );
}

export interface PublicMosquePreviewCardProps {
  mosqueName: string;
  slug: string;
  mosqueAddress: string;
  className?: string;
}

/** Browser-style preview card showing a mosque's public transparency page summary. */
export function PublicMosquePreviewCard({
  mosqueName,
  slug,
  mosqueAddress,
  className,
}: PublicMosquePreviewCardProps) {
  const displaySlug = slug.trim() || "nama-masjid";
  const displayName = mosqueName.trim() || "Masjid Al-Ikhlas";
  const displayAddress = mosqueAddress.trim() || "Jl. Merdeka No. 10, Bandung";

  return (
    <div
      className={cn(
        "overflow-hidden rounded-2xl border border-border bg-card shadow-sm",
        className
      )}
    >
      <div className="flex items-center gap-2 border-b border-border bg-muted/40 px-4 py-2.5 font-mono text-xs text-muted-foreground">
        <Globe className="size-3.5 shrink-0" aria-hidden="true" />
        <span className="truncate">
          idarah / <span className="font-medium text-foreground">{displaySlug}</span>
        </span>
      </div>

      <div className="space-y-5 p-5">
        <div className="flex items-start justify-between gap-3">
          <div className="flex min-w-0 items-start gap-3">
            <div className="flex size-10 shrink-0 items-center justify-center rounded-xl border border-secondary/40 bg-secondary/25 text-foreground">
              <Building2 className="size-5" aria-hidden="true" />
            </div>
            <div className="min-w-0">
              <p className="truncate text-base font-semibold tracking-tight text-foreground">
                {displayName}
              </p>
              <p className="mt-0.5 truncate text-xs text-muted-foreground">{displayAddress}</p>
            </div>
          </div>
          <Badge variant="secondary" className="shrink-0 rounded-full">
            Publik
          </Badge>
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div className="rounded-xl border border-border bg-muted/25 p-3.5">
            <p className="text-xs font-semibold text-foreground">Dana Tidak Terikat</p>
            <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
              Operasional &amp; kegiatan umum
            </p>
            <span className="mt-2.5 inline-flex rounded-full bg-background px-2 py-0.5 text-[11px] font-medium text-muted-foreground ring-1 ring-border">
              Siap dicatat
            </span>
          </div>
          <div className="rounded-xl border border-border bg-muted/25 p-3.5">
            <p className="text-xs font-semibold text-foreground">Dana Terikat</p>
            <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
              Zakat, wakaf &amp; amanah khusus
            </p>
            <span className="mt-2.5 inline-flex rounded-full border border-secondary/50 bg-secondary/25 px-2 py-0.5 text-[11px] font-medium text-foreground">
              Terpisah aman
            </span>
          </div>
        </div>

        <div className="flex items-center gap-2 border-t border-border pt-3.5 text-xs text-muted-foreground">
          <ShieldCheck
            className="size-4 shrink-0 text-primary dark:text-secondary"
            aria-hidden="true"
          />
          <span>Data jamaah &amp; arsip internal otomatis tersembunyi.</span>
        </div>
      </div>
    </div>
  );
}

interface RegisterPreviewPanelProps {
  mosqueName: string;
  slug: string;
  mosqueAddress: string;
}

/** Right-column live preview card mirroring the mosque details entered during SaaS registration. */
export function RegisterPreviewPanel({
  mosqueName,
  slug,
  mosqueAddress,
}: RegisterPreviewPanelProps) {
  return (
    <div className="mx-auto w-full max-w-lg space-y-6">
      <div className="space-y-4">
        <div className="inline-flex items-center gap-2 rounded-full border border-secondary/60 bg-secondary/20 px-3 py-1 text-xs font-medium text-foreground shadow-xs">
          <span className="size-1.5 rounded-full bg-secondary" aria-hidden="true" />
          Pratinjau Langsung
        </div>
        <h2 className="text-2xl font-bold tracking-tight leading-tight text-balance xl:text-3xl">
          Halaman publik masjid Anda, <span className="text-primary">siap dibagikan.</span>
        </h2>
      </div>

      <PublicMosquePreviewCard mosqueName={mosqueName} slug={slug} mosqueAddress={mosqueAddress} />

      <p className="text-xs leading-relaxed text-muted-foreground">
        Slug URL publik dan pengaturan visibilitas halaman masih dapat disesuaikan sebelum
        dipublikasikan ke jamaah.
      </p>
    </div>
  );
}
