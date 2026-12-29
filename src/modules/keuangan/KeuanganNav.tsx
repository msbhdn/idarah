import { Heading } from "@/components/heading";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import type { MosqueRole } from "@/db/schema/core";
import { hasPermission } from "@/lib/rbac";
import { Link, useRouterState } from "@tanstack/react-router";
import { useEffect, useRef, type ReactNode } from "react";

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
  const pathname = useRouterState({ select: (s) => s.location.pathname });
  const basePath = slug ? `/app/${slug}/keuangan` : "/app/keuangan";
  const activeTab =
    visibleTabs.find((tab) => {
      const href = `${basePath}/${tab.key}`;
      return pathname === href || pathname.startsWith(`${href}/`);
    })?.key ?? null;

  const scrollRef = useRef<HTMLDivElement>(null);
  const isInitialRef = useRef(true);

  useEffect(() => {
    const container = scrollRef.current;
    if (!container || !activeTab) return;

    const activeEl = container.querySelector<HTMLElement>("[data-active]");
    if (!activeEl) return;

    const containerRect = container.getBoundingClientRect();
    const tabRect = activeEl.getBoundingClientRect();
    const targetLeft =
      container.scrollLeft +
      (tabRect.left - containerRect.left) -
      (containerRect.width - tabRect.width) / 2;

    const prefersReducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const behavior: ScrollBehavior =
      isInitialRef.current || prefersReducedMotion ? "instant" : "smooth";
    isInitialRef.current = false;

    container.scrollTo({ left: targetLeft, behavior });
  }, [activeTab]);

  return (
    <div className="space-y-6">
      <Heading
        title="Keuangan"
        description="Kelola buku kas multi-akun, pos dana ISAK 35, pencatatan transaksi, verifikasi pengawas, dan tutup buku bulanan."
      />

      <Tabs
        value={activeTab}
        className="sticky top-14 z-10 ml-[calc(50%-50cqi)] w-[100cqi] border-b bg-background"
      >
        <div
          ref={scrollRef}
          className="no-scrollbar mx-auto w-full max-w-6xl overflow-x-auto overflow-y-hidden"
        >
          <div className="w-max px-4 lg:px-6">
            <TabsList variant="line" className="group-data-horizontal/tabs:h-12 px-0 pb-1">
              {visibleTabs.map((tab) =>
                slug ? (
                  <TabsTrigger
                    key={tab.key}
                    nativeButton={false}
                    render={<Link to={SAAS_TO[tab.key]} params={{ slug }} />}
                    value={tab.key}
                  >
                    {tab.label}
                  </TabsTrigger>
                ) : (
                  <TabsTrigger
                    key={tab.key}
                    nativeButton={false}
                    render={<Link to={SELF_HOST_TO[tab.key]} />}
                    value={tab.key}
                  >
                    {tab.label}
                  </TabsTrigger>
                )
              )}
            </TabsList>
          </div>
        </div>
      </Tabs>
      {children}
    </div>
  );
}
