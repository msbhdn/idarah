import { Link } from "@tanstack/react-router";
import type { ReactNode } from "react";
import type { MosqueRole } from "@/db/schema/core";
import { hasPermission } from "@/lib/rbac";

const TABS = [
  { key: "transaksi", label: "Transaksi" },
  { key: "akun", label: "Akun Kas" },
  { key: "dana", label: "Pos Dana & Kategori" },
  { key: "tutup-buku", label: "Tutup Buku" },
  { key: "laporan", label: "Laporan" },
] as const;

type KeuanganTabKey = (typeof TABS)[number]["key"];

const SELF_HOST_TO: Record<
  KeuanganTabKey,
  | "/app/keuangan/transaksi"
  | "/app/keuangan/akun"
  | "/app/keuangan/dana"
  | "/app/keuangan/tutup-buku"
  | "/app/keuangan/laporan"
> = {
  transaksi: "/app/keuangan/transaksi",
  akun: "/app/keuangan/akun",
  dana: "/app/keuangan/dana",
  "tutup-buku": "/app/keuangan/tutup-buku",
  laporan: "/app/keuangan/laporan",
};

const SAAS_TO: Record<
  KeuanganTabKey,
  | "/app/$slug/keuangan/transaksi"
  | "/app/$slug/keuangan/akun"
  | "/app/$slug/keuangan/dana"
  | "/app/$slug/keuangan/tutup-buku"
  | "/app/$slug/keuangan/laporan"
> = {
  transaksi: "/app/$slug/keuangan/transaksi",
  akun: "/app/$slug/keuangan/akun",
  dana: "/app/$slug/keuangan/dana",
  "tutup-buku": "/app/$slug/keuangan/tutup-buku",
  laporan: "/app/$slug/keuangan/laporan",
};

const TAB_CLASS =
  "px-3 py-1.5 rounded-md text-sm font-medium text-muted-foreground hover:bg-accent hover:text-foreground transition-colors [&.active]:bg-primary [&.active]:text-primary-foreground";

function isTabVisible(key: KeuanganTabKey, role: MosqueRole): boolean {
  if (key === "transaksi") {
    return (
      hasPermission(role, "transaction:read") || hasPermission(role, "transaction:read_own_program")
    );
  }
  if (key === "akun" || key === "dana") {
    return hasPermission(role, "finance_master:read");
  }
  if (key === "tutup-buku") {
    return hasPermission(role, "period_lock:read");
  }
  return (
    hasPermission(role, "finance_report:read") ||
    hasPermission(role, "finance_report:read_summary") ||
    hasPermission(role, "finance_report:read_own_program")
  );
}

export function KeuanganNav({
  slug,
  role,
  children,
}: {
  slug?: string;
  role: MosqueRole;
  children: ReactNode;
}) {
  const visibleTabs = TABS.filter((tab) => isTabVisible(tab.key, role));

  return (
    <div className="space-y-6">
      <div className="space-y-3 border-b pb-3">
        <div>
          <h2 className="text-2xl font-bold tracking-tight">Keuangan</h2>
          <p className="text-sm text-muted-foreground">
            Kelola buku kas multi-akun, pos dana ISAK 35, pencatatan transaksi, verifikasi pengawas,
            dan tutup buku bulanan.
          </p>
        </div>
        <nav className="flex flex-wrap gap-1.5" aria-label="Submenu Keuangan">
          {visibleTabs.map((tab) =>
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
