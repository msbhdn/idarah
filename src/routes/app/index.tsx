import { createFileRoute, Link, redirect, useRouter } from "@tanstack/react-router";
import { Building2, LogOut, Plus } from "lucide-react";
import { DashboardHome } from "@/components/layout/DashboardHome";
import { DashboardShell } from "@/components/layout/DashboardShell";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { authClient } from "@/lib/auth/client";
import { canUserCreateAdditionalMosque, MAX_ACTIVE_MOSQUES_PER_USER } from "@/lib/mosque-quota";
import { ROLE_LABELS } from "@/lib/rbac";
import { getDashboardOverviewFn } from "@/modules/kelembagaan/server";

export const Route = createFileRoute("/app/")({
  loader: async ({ context }) => {
    const { boot } = context;
    if (boot.mode === "saas" && boot.memberships.length === 1) {
      throw redirect({
        to: "/app/$slug",
        params: { slug: boot.memberships[0]!.mosqueSlug },
      });
    }
    const overview =
      boot.mode === "self-host" && boot.memberships.length > 0
        ? await getDashboardOverviewFn()
        : null;
    return { boot, overview };
  },
  component: AppIndexPage,
});

function AppIndexPage() {
  const { boot, overview } = Route.useLoaderData();
  const router = useRouter();

  if (boot.mode === "self-host") {
    const active = boot.memberships[0];
    if (!active) {
      return (
        <div className="min-h-screen flex items-center justify-center p-4">
          <Card className="max-w-md w-full">
            <CardHeader>
              <CardTitle>Akses Belum Diberikan</CardTitle>
              <CardDescription>
                Akun Anda belum terdaftar sebagai pengurus aktif di masjid ini.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <Button
                variant="outline"
                onClick={async () => {
                  await authClient.signOut();
                  await router.navigate({ to: "/login" });
                }}
              >
                Keluar
              </Button>
            </CardContent>
          </Card>
        </div>
      );
    }

    return (
      <DashboardShell
        mode="self-host"
        mosque={{
          id: active.mosqueId,
          name: active.mosqueName,
          slug: active.mosqueSlug,
        }}
        role={active.role}
        userName={boot.user!.name}
        userEmail={boot.user!.email}
        defaultSidebarOpen={boot.sidebarOpen}
      >
        <DashboardHome
          mode="self-host"
          mosque={{
            id: active.mosqueId,
            name: active.mosqueName,
            slug: active.mosqueSlug,
          }}
          role={active.role}
          overview={overview!}
        />
      </DashboardShell>
    );
  }

  const canAddMosque = canUserCreateAdditionalMosque(boot.memberships);

  return (
    <div className="min-h-screen bg-muted/30 p-4 lg:p-8">
      <div className="max-w-3xl mx-auto space-y-6">
        <div className="flex items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold tracking-tight">Pilih Masjid</h1>
            <p className="text-sm text-muted-foreground">
              Masuk sebagai {boot.user!.name} ({boot.user!.email}) - {boot.memberships.length}/
              {MAX_ACTIVE_MOSQUES_PER_USER} masjid aktif
            </p>
          </div>
          <div className="flex gap-2">
            {canAddMosque && (
              <Button
                render={<Link to="/register" />}
                nativeButton={false}
                variant="outline"
                size="sm"
              >
                <Plus className="h-4 w-4" />
                <span>Daftar Masjid Baru</span>
                <span className="text-xs text-muted-foreground">
                  ({boot.memberships.length}/{MAX_ACTIVE_MOSQUES_PER_USER})
                </span>
              </Button>
            )}
            <Button
              variant="ghost"
              size="sm"
              onClick={async () => {
                await authClient.signOut();
                await router.navigate({ to: "/login" });
              }}
            >
              <LogOut className="h-4 w-4" />
            </Button>
          </div>
        </div>

        {boot.memberships.length === 0 ? (
          <Card>
            <CardHeader>
              <CardTitle>Belum Tergabung ke Masjid</CardTitle>
              <CardDescription>
                Daftarkan masjid baru atau buka link undangan dari Admin/Ketua masjid Anda.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <Button render={<Link to="/register" />} nativeButton={false}>
                Daftarkan Masjid Baru
              </Button>
            </CardContent>
          </Card>
        ) : (
          <div className="grid gap-4 sm:grid-cols-2">
            {boot.memberships.map((m) => (
              <Link key={m.mosqueId} to="/app/$slug" params={{ slug: m.mosqueSlug }}>
                <Card className="hover:border-primary transition-colors cursor-pointer h-full">
                  <CardHeader>
                    <div className="flex items-center justify-between gap-2">
                      <Building2 className="h-5 w-5 text-primary" />
                      <Badge variant="secondary">{ROLE_LABELS[m.role]}</Badge>
                    </div>
                    <CardTitle className="text-lg pt-2">{m.mosqueName}</CardTitle>
                    <CardDescription>/{m.mosqueSlug}</CardDescription>
                  </CardHeader>
                </Card>
              </Link>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
