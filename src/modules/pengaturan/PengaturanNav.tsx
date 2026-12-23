import { Link } from "@tanstack/react-router";
import type { ReactNode } from "react";

const TABS = [
  { key: "profil", label: "Profil & Logo" },
  { key: "publikasi", label: "Publikasi & Privasi" },
] as const;

type PengaturanTabKey = (typeof TABS)[number]["key"];

const SELF_HOST_TO: Record<
  PengaturanTabKey,
  "/app/pengaturan/profil" | "/app/pengaturan/publikasi"
> = {
  profil: "/app/pengaturan/profil",
  publikasi: "/app/pengaturan/publikasi",
};

const SAAS_TO: Record<
  PengaturanTabKey,
  "/app/$slug/pengaturan/profil" | "/app/$slug/pengaturan/publikasi"
> = {
  profil: "/app/$slug/pengaturan/profil",
  publikasi: "/app/$slug/pengaturan/publikasi",
};

const TAB_CLASS =
  "px-3 py-1.5 rounded-md text-sm font-medium text-muted-foreground hover:bg-accent hover:text-foreground transition-colors [&.active]:bg-primary [&.active]:text-primary-foreground";

export function PengaturanNav({ slug, children }: { slug?: string; children: ReactNode }) {
  return (
    <div className="space-y-6">
      <div className="space-y-3 border-b pb-3">
        <div>
          <h2 className="text-2xl font-bold tracking-tight">Pengaturan Masjid</h2>
          <p className="text-sm text-muted-foreground">
            Kelola profil resmi, logo masjid, dan preferensi transparansi halaman publik.
          </p>
        </div>
        <nav className="flex flex-wrap gap-1.5" aria-label="Submenu Pengaturan Masjid">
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
