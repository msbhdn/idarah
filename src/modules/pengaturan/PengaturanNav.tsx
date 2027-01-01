import { Link, useRouterState } from "@tanstack/react-router";
import type { ReactNode } from "react";
import { Heading } from "@/components/heading";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";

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

export function PengaturanNav({ slug, children }: { slug?: string; children: ReactNode }) {
  const pathname = useRouterState({ select: (s) => s.location.pathname });
  const basePath = slug ? `/app/${slug}/pengaturan` : "/app/pengaturan";
  const activeTab =
    TABS.find((tab) => {
      const href = `${basePath}/${tab.key}`;
      return pathname === href || pathname.startsWith(`${href}/`);
    })?.key ?? null;

  return (
    <div className="space-y-6">
      <Heading
        title="Pengaturan Masjid"
        description="Kelola profil resmi, logo masjid, dan preferensi transparansi halaman publik."
      />

      <Tabs
        value={activeTab}
        className="sticky top-14 z-10 ml-[calc(50%-50cqi)] w-[100cqi] border-b bg-background"
      >
        <div className="no-scrollbar mx-auto w-full max-w-6xl overflow-x-auto overflow-y-hidden">
          <div className="w-max px-4 lg:px-6">
            <TabsList variant="line" className="group-data-horizontal/tabs:h-12 px-0 pb-1">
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
