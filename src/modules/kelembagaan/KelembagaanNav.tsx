import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Link, useRouterState } from "@tanstack/react-router";
import { useEffect, useRef, type ReactNode } from "react";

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

export function KelembagaanNav({ slug, children }: { slug?: string; children: ReactNode }) {
  const pathname = useRouterState({ select: (s) => s.location.pathname });
  const basePath = slug ? `/app/${slug}/kelembagaan` : "/app/kelembagaan";
  const activeTab =
    TABS.find((tab) => {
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
      <div>
        <h2 className="text-2xl font-bold tracking-tight">Perencanaan &amp; Kelembagaan</h2>
        <p className="text-sm text-muted-foreground -mb-2">
          Kelola periode kepengurusan, bidang &amp; tupoksi, dokumen legalitas, serta program kerja
          dan RAB.
        </p>
      </div>
      <Tabs
        value={activeTab}
        className="sticky top-14 z-10 -mx-4 border-b bg-background lg:top-0 lg:mx-0"
      >
        <div ref={scrollRef} className="no-scrollbar overflow-x-auto overflow-y-hidden">
          <div className="w-max px-4 lg:px-0">
            <TabsList variant="line" className="group-data-horizontal/tabs:h-12">
              {TABS.map((tab) =>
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
