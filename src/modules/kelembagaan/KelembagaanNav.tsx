import { Link } from "@tanstack/react-router";
import type { ReactNode } from "react";

const TABS = [
  { key: "periode", label: "Periode" },
  { key: "struktur", label: "Bidang & Struktur" },
  { key: "legalitas", label: "Dokumen Legalitas" },
  { key: "proker", label: "Program Kerja & RAB" },
] as const;

type KelembagaanTabKey = (typeof TABS)[number]["key"];

const SELF_HOST_TO: Record<
  KelembagaanTabKey,
  | "/app/kelembagaan/periode"
  | "/app/kelembagaan/struktur"
  | "/app/kelembagaan/legalitas"
  | "/app/kelembagaan/proker"
> = {
  periode: "/app/kelembagaan/periode",
  struktur: "/app/kelembagaan/struktur",
  legalitas: "/app/kelembagaan/legalitas",
  proker: "/app/kelembagaan/proker",
};

const SAAS_TO: Record<
  KelembagaanTabKey,
  | "/app/$slug/kelembagaan/periode"
  | "/app/$slug/kelembagaan/struktur"
  | "/app/$slug/kelembagaan/legalitas"
  | "/app/$slug/kelembagaan/proker"
> = {
  periode: "/app/$slug/kelembagaan/periode",
  struktur: "/app/$slug/kelembagaan/struktur",
  legalitas: "/app/$slug/kelembagaan/legalitas",
  proker: "/app/$slug/kelembagaan/proker",
};

const TAB_CLASS =
  "px-3 py-1.5 rounded-md text-sm font-medium text-muted-foreground hover:bg-accent hover:text-foreground transition-colors [&.active]:bg-primary [&.active]:text-primary-foreground";

export function KelembagaanNav({ slug, children }: { slug?: string; children: ReactNode }) {
  return (
    <div className="space-y-6">
      <div className="space-y-3 border-b pb-3">
        <div>
          <h2 className="text-2xl font-bold tracking-tight">Perencanaan &amp; Kelembagaan</h2>
          <p className="text-sm text-muted-foreground">
            Kelola periode kepengurusan, bidang &amp; tupoksi, dokumen legalitas, serta program
            kerja dan RAB.
          </p>
        </div>
        <nav className="flex flex-wrap gap-1.5" aria-label="Submenu Kelembagaan">
          {TABS.map((tab) =>
            slug ? (
              <Link key={tab.key} to={SAAS_TO[tab.key]} params={{ slug }} className={TAB_CLASS}>
                {tab.label}
              </Link>
            ) : (
              <Link key={tab.key} to={SELF_HOST_TO[tab.key]} className={TAB_CLASS}>
                {tab.label}
              </Link>
            )
          )}
        </nav>
      </div>
      {children}
    </div>
  );
}
