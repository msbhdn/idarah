import { useState } from "react";
import { Link } from "@tanstack/react-router";
import {
  ArrowRight,
  Check,
  FileText,
  Globe,
  Landmark,
  Lock,
  MessageSquare,
  ShieldCheck,
  Wallet,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";

type ModuleKey = "kelembagaan" | "keuangan" | "administrasi" | "pengawasan" | "publik";

interface ShowcaseModule {
  key: ModuleKey;
  label: string;
  caption: string;
  icon: typeof Landmark;
  comingSoon: boolean;
}

const SHOWCASE_MODULES = [
  {
    key: "kelembagaan",
    label: "Perencanaan & Kelembagaan",
    caption: "Struktur periode, legalitas, dan progres program kerja.",
    icon: Landmark,
    comingSoon: false,
  },
  {
    key: "keuangan",
    label: "Keuangan ISAK 35",
    caption: "Angka ilustrasi untuk pemisahan dana terikat dan tidak terikat.",
    icon: Wallet,
    comingSoon: false,
  },
  {
    key: "administrasi",
    label: "Administrasi & Arsip",
    caption: "Pratinjau rencana penomoran surat, disposisi, dan data jamaah.",
    icon: FileText,
    comingSoon: true,
  },
  {
    key: "pengawasan",
    label: "Pengawasan & Evaluasi",
    caption: "Pratinjau rencana jejak audit append-only dan tindak lanjut temuan.",
    icon: ShieldCheck,
    comingSoon: true,
  },
  {
    key: "publik",
    label: "Transparansi & Onboarding",
    caption: "Kontrol halaman publik /[slug] dan tautan undangan pengurus.",
    icon: Globe,
    comingSoon: false,
  },
] as const satisfies readonly ShowcaseModule[];

function ModulePreviewBody({ activeKey }: { activeKey: ModuleKey }) {
  if (activeKey === "kelembagaan") {
    return (
      <>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <p className="text-xs text-muted-foreground">Periode Aktif · Contoh Ilustrasi</p>
            <p className="text-lg font-semibold tracking-tight">Periode 2026-2029</p>
          </div>
          <Badge variant="secondary">Aktif</Badge>
        </div>

        <div className="flex flex-wrap gap-2">
          <span className="inline-flex items-center gap-1.5 rounded-full border border-border bg-muted/40 px-3 py-1 text-xs font-medium text-foreground">
            <span className="size-1.5 rounded-full bg-emerald-600 dark:bg-emerald-400" />
            SK DKM · Berlaku
          </span>
          <span className="inline-flex items-center gap-1.5 rounded-full border border-border bg-muted/40 px-3 py-1 text-xs font-medium text-foreground">
            <span className="size-1.5 rounded-full bg-amber-600 dark:bg-amber-400" />
            IMB/PBG · Segera Berakhir
          </span>
        </div>

        <div className="space-y-3 border-t border-border pt-4">
          {[
            { name: "Kajian Jumat Rutin", progress: 80 },
            { name: "Renovasi Tempat Wudhu", progress: 45 },
          ].map((item) => (
            <div key={item.name} className="space-y-1.5">
              <div className="flex items-center justify-between text-sm">
                <span className="font-medium text-foreground">{item.name}</span>
                <span className="tabular-nums text-muted-foreground">{item.progress}%</span>
              </div>
              <div className="h-2 w-full overflow-hidden rounded-full bg-muted">
                <div
                  className="h-full rounded-full bg-primary"
                  style={{ width: `${item.progress}%` }}
                />
              </div>
            </div>
          ))}
        </div>
      </>
    );
  }

  if (activeKey === "keuangan") {
    return (
      <>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="text-xs font-medium text-muted-foreground">Contoh Ilustrasi</span>
          <Badge variant="secondary" className="gap-1">
            <ShieldCheck className="size-3" aria-hidden="true" />
            92% diverifikasi Pengawas
          </Badge>
        </div>

        <div>
          <p className="text-xs text-muted-foreground">Total Saldo Kas</p>
          <p className="mt-1 text-2xl font-bold tracking-tight tabular-nums text-foreground sm:text-3xl">
            Rp 148.500.000
          </p>
        </div>

        <div className="divide-y divide-border rounded-xl border border-border bg-muted/20">
          <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 px-4 py-3">
            <div>
              <p className="text-sm font-medium text-foreground">Dana Tidak Terikat</p>
              <p className="text-xs text-muted-foreground">Operasional &amp; infak umum</p>
            </div>
            <p className="text-sm font-semibold tabular-nums text-foreground">Rp 64.250.000</p>
          </div>
          <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 px-4 py-3">
            <div>
              <p className="text-sm font-medium text-foreground">Dana Terikat</p>
              <p className="text-xs text-muted-foreground">Zakat, Wakaf, Pembangunan</p>
            </div>
            <p className="text-sm font-semibold tabular-nums text-foreground">Rp 84.250.000</p>
          </div>
        </div>

        <div className="flex flex-wrap gap-2">
          {["Void Beralasan", "Tutup Buku", "Ekspor PDF/Excel"].map((tag) => (
            <Badge key={tag} variant="outline" className="rounded-full font-normal">
              {tag}
            </Badge>
          ))}
        </div>
      </>
    );
  }

  if (activeKey === "administrasi") {
    return (
      <>
        <div className="rounded-xl border border-secondary/60 bg-secondary/15 px-4 py-2.5 text-xs text-foreground/80">
          <span className="font-semibold text-foreground">Segera Hadir:</span> Modul ini sedang
          disiapkan dalam peta jalan pengembangan Idarah.
        </div>

        <div className="space-y-1.5">
          <p className="text-xs text-muted-foreground">Contoh Format Penomoran Otomatis</p>
          <p className="rounded-lg border border-border bg-muted/20 px-3.5 py-2.5 font-mono text-sm font-medium text-foreground">
            042/DKM-IMR/A/XII/2026
          </p>
        </div>

        <div className="space-y-2">
          <p className="text-xs text-muted-foreground">Alur Disposisi Surat</p>
          <div className="flex flex-wrap items-center gap-2 text-xs font-medium">
            <span className="rounded-full border border-border bg-background px-3 py-1">
              Menunggu
            </span>
            <ArrowRight className="size-3.5 text-muted-foreground" aria-hidden="true" />
            <span className="rounded-full border border-border bg-background px-3 py-1">
              Diproses
            </span>
            <ArrowRight className="size-3.5 text-muted-foreground" aria-hidden="true" />
            <span className="rounded-full border border-secondary/60 bg-secondary px-3 py-1 text-secondary-foreground">
              Selesai
            </span>
          </div>
        </div>

        <div className="flex items-center gap-2 border-t border-border pt-4 text-xs text-muted-foreground">
          <Lock className="size-3.5 shrink-0 text-primary dark:text-secondary" aria-hidden="true" />
          <span>Data KK &amp; Jamaah · Internal Only</span>
        </div>
      </>
    );
  }

  if (activeKey === "pengawasan") {
    return (
      <>
        <div className="rounded-xl border border-secondary/60 bg-secondary/15 px-4 py-2.5 text-xs text-foreground/80">
          <span className="font-semibold text-foreground">Segera Hadir:</span> Modul ini sedang
          disiapkan dalam peta jalan pengembangan Idarah.
        </div>

        <div className="space-y-2">
          <p className="text-xs text-muted-foreground">Contoh Jejak Audit Append-Only</p>
          <div className="divide-y divide-border rounded-xl border border-border bg-muted/20 text-xs">
            <div className="flex items-center justify-between gap-3 px-3.5 py-2.5">
              <span className="font-mono font-medium text-foreground">TX_VERIFIED</span>
              <span className="text-muted-foreground">Pengawas</span>
            </div>
            <div className="flex items-center justify-between gap-3 px-3.5 py-2.5">
              <span className="font-mono font-medium text-foreground">PERIOD_LOCKED</span>
              <span className="text-muted-foreground">Tutup Buku</span>
            </div>
          </div>
        </div>

        <div className="space-y-2">
          <p className="text-xs text-muted-foreground">Siklus Temuan Evaluasi</p>
          <div className="flex flex-wrap items-center gap-2 text-xs font-medium">
            <span className="rounded-full border border-border bg-background px-3 py-1">
              Terbuka
            </span>
            <ArrowRight className="size-3.5 text-muted-foreground" aria-hidden="true" />
            <span className="rounded-full border border-border bg-background px-3 py-1">
              Tindak Lanjut
            </span>
            <ArrowRight className="size-3.5 text-muted-foreground" aria-hidden="true" />
            <span className="rounded-full border border-secondary/60 bg-secondary px-3 py-1 text-secondary-foreground">
              Ditutup Pengawas
            </span>
          </div>
        </div>
      </>
    );
  }

  return (
    <>
      <div className="flex items-center gap-2 rounded-lg border border-border bg-muted/30 px-3.5 py-2 font-mono text-xs text-muted-foreground">
        <Globe className="size-3.5 shrink-0 text-primary dark:text-secondary" aria-hidden="true" />
        <span className="truncate text-foreground">idarah / masjid-al-ikhlas</span>
      </div>

      <div className="space-y-2">
        <p className="text-xs text-muted-foreground">Pengaturan Transparansi Publik</p>
        <div className="divide-y divide-border rounded-xl border border-border bg-muted/20">
          {["Saldo Pos Dana", "Struktur Pengurus", "Anonimisasi Donatur"].map((label) => (
            <div key={label} className="flex items-center justify-between px-3.5 py-2.5 text-sm">
              <span className="font-medium text-foreground">{label}</span>
              <span className="inline-flex size-5 items-center justify-center rounded-full bg-secondary text-secondary-foreground">
                <Check className="size-3" aria-hidden="true" />
              </span>
            </div>
          ))}
        </div>
      </div>

      <div className="flex items-center gap-2.5 rounded-xl border border-border bg-muted/30 px-3.5 py-2.5 text-xs">
        <MessageSquare
          className="size-4 shrink-0 text-primary dark:text-secondary"
          aria-hidden="true"
        />
        <div>
          <p className="font-medium text-foreground">Tautan Undangan WhatsApp</p>
          <p className="text-muted-foreground">Berlaku 1-30 hari · Verifikasi email otomatis</p>
        </div>
      </div>
    </>
  );
}

export function ModuleShowcaseSection({ isLoggedIn = false }: { isLoggedIn?: boolean }) {
  const [activeKey, setActiveKey] = useState<ModuleKey>("keuangan");
  const activeModule =
    SHOWCASE_MODULES.find((item) => item.key === activeKey) ?? SHOWCASE_MODULES[1];

  return (
    <section id="modul" className="border-t border-border py-16 sm:py-24">
      <div className="mx-auto grid w-full max-w-6xl gap-10 px-4 sm:px-6 lg:grid-cols-[0.82fr_1.18fr] lg:items-start lg:gap-12 lg:px-8">
        <div className="min-w-0">
          <h2 className="text-3xl font-bold leading-tight tracking-tight text-balance sm:text-4xl">
            Empat modul terpadu untuk tata kelola DKM.
          </h2>
          <p className="mt-3 text-base leading-relaxed text-muted-foreground">
            Dirancang mengikuti alur kerja nyata pengurus masjid, dari struktur kelembagaan hingga
            laporan publik yang terverifikasi.
          </p>

          <div className="mt-6 flex flex-wrap gap-2 lg:mt-8 lg:flex-col lg:gap-1.5">
            {SHOWCASE_MODULES.map((item) => {
              const Icon = item.icon;
              const isActive = item.key === activeKey;

              return (
                <button
                  key={item.key}
                  type="button"
                  aria-pressed={isActive}
                  onClick={() => setActiveKey(item.key)}
                  className={cn(
                    "flex max-w-full items-center justify-between gap-2 rounded-xl px-3 py-2 text-left text-xs font-medium transition-colors sm:text-sm lg:w-full lg:gap-3 lg:px-3.5 lg:py-3",
                    isActive
                      ? "border border-secondary/60 bg-card text-foreground shadow-sm"
                      : "border border-border/70 bg-muted/30 text-muted-foreground hover:bg-muted/60 hover:text-foreground lg:border-transparent lg:bg-transparent"
                  )}
                >
                  <span className="flex min-w-0 items-center gap-2">
                    <Icon
                      className={cn(
                        "size-4 shrink-0",
                        isActive ? "text-primary dark:text-secondary" : ""
                      )}
                      aria-hidden="true"
                    />
                    <span>{item.label}</span>
                  </span>
                  {item.comingSoon && (
                    <Badge variant="outline" className="shrink-0 text-[11px] font-normal">
                      Segera Hadir
                    </Badge>
                  )}
                </button>
              );
            })}
          </div>
        </div>

        <div className="min-w-0 rounded-3xl border border-border/70 bg-muted/20 bg-dot-grid p-4 sm:p-8">
          <div className="overflow-hidden rounded-2xl border border-border bg-card shadow-sm">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border px-4 py-3.5 sm:px-5">
              <div className="flex min-w-0 items-center gap-2 text-sm font-semibold text-foreground">
                <activeModule.icon
                  className="size-4 shrink-0 text-primary dark:text-secondary"
                  aria-hidden="true"
                />
                <span className="truncate">{activeModule.label}</span>
              </div>
              <Badge variant={activeModule.comingSoon ? "outline" : "secondary"}>
                {activeModule.comingSoon ? "Segera Hadir" : "Aktif"}
              </Badge>
            </div>

            <div className="space-y-5 p-4 sm:p-6">
              <ModulePreviewBody activeKey={activeKey} />
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border bg-muted/30 px-4 py-3 text-xs sm:px-5">
              <span className="text-muted-foreground">{activeModule.caption}</span>
              <Link
                to={isLoggedIn ? "/app" : "/register"}
                className="inline-flex shrink-0 items-center gap-1 font-medium text-foreground transition-colors hover:text-primary"
              >
                Mulai sekarang
                <ArrowRight className="size-3.5" aria-hidden="true" />
              </Link>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
