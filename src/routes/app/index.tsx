import { createFileRoute, Link, redirect, useRouter } from "@tanstack/react-router";
import { LogOut } from "lucide-react";
import { useState } from "react";
import { DashboardHome } from "@/components/layout/DashboardHome";
import { DashboardShell } from "@/components/layout/DashboardShell";
import { AuthSplitLayout } from "@/components/layout/PublicChrome";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Field, FieldDescription, FieldGroup, FieldLabel } from "@/components/ui/field";
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { toast } from "@/components/ui/toast";
import type { MosqueRole } from "@/db/schema/core";
import { authClient } from "@/lib/auth/client";
import { translateBetterAuthError } from "@/lib/auth/errors";
import { canUserCreateAdditionalMosque, MAX_ACTIVE_MOSQUES_PER_USER } from "@/lib/mosque-quota";
import { ROLE_LABELS } from "@/lib/rbac";
import { getDashboardOverviewFn } from "@/modules/kelembagaan/server";
import { LoginShowcasePanel } from "@/modules/onboarding/AuthShowcasePanels";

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

  async function handleLogout() {
    try {
      const res = await authClient.signOut();
      if (res?.error) {
        toast.add({
          type: "error",
          title: "Gagal keluar",
          description: translateBetterAuthError(res.error, "Gagal keluar dari akun."),
        });
        return;
      }
      await router.navigate({ to: "/login" });
    } catch (err) {
      toast.add({
        type: "error",
        title: "Gagal keluar",
        description: translateBetterAuthError(err, "Gagal keluar dari akun."),
      });
    }
  }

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
              <Button variant="outline" onClick={() => void handleLogout()}>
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
          logoUrl: active.mosqueLogoUrl,
        }}
        role={active.role}
        userName={boot.user!.name}
        userEmail={boot.user!.email}
        userImage={boot.user!.image}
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

  return (
    <SaasMosquePicker
      userName={boot.user!.name}
      userEmail={boot.user!.email}
      memberships={boot.memberships}
      onLogout={handleLogout}
    />
  );
}

interface SaasMosquePickerProps {
  userName: string;
  userEmail: string;
  memberships: Array<{
    mosqueId: string;
    mosqueSlug: string;
    mosqueName: string;
    role: MosqueRole;
  }>;
  onLogout: () => Promise<void>;
}

function SaasMosquePicker({ userName, userEmail, memberships, onLogout }: SaasMosquePickerProps) {
  const router = useRouter();
  const [selectedSlug, setSelectedSlug] = useState(memberships[0]?.mosqueSlug ?? "");
  const canAddMosque = canUserCreateAdditionalMosque(memberships);
  const selectedMembership = memberships.find((m) => m.mosqueSlug === selectedSlug) ?? null;

  const selectItems = memberships.map((m) => ({
    value: m.mosqueSlug,
    label: `${m.mosqueName} (${ROLE_LABELS[m.role]})`,
  }));

  return (
    <AuthSplitLayout
      aside={<LoginShowcasePanel />}
      asideClassName="bg-zinc-950 bg-none p-0 xl:p-0"
      topRightSlot={
        <Button variant="ghost" size="sm" onClick={() => void onLogout()}>
          <LogOut data-icon="inline-start" />
          <span>Keluar</span>
        </Button>
      }
    >
      <div>
        <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">Pilih Masjid</h1>
        <p className="mt-1.5 text-sm text-muted-foreground">
          Masuk sebagai {userName} ({userEmail}) - {memberships.length}/
          {MAX_ACTIVE_MOSQUES_PER_USER} masjid aktif.
        </p>
      </div>

      {memberships.length === 0 ? (
        <div className="mt-8 space-y-5">
          <div className="rounded-xl border border-border bg-muted/40 p-4 text-sm text-muted-foreground">
            <p className="font-medium text-foreground">Belum Tergabung ke Masjid</p>
            <p className="mt-1 leading-relaxed">
              Daftarkan masjid baru atau buka tautan undangan dari Admin/Ketua masjid Anda.
            </p>
          </div>
          <Button render={<Link to="/register" />} nativeButton={false} className="h-11 w-full">
            Daftarkan Masjid Baru
          </Button>
        </div>
      ) : (
        <form
          className="mt-8 flex flex-col gap-6"
          onSubmit={(e) => {
            e.preventDefault();
            if (!selectedSlug) return;
            void router.navigate({
              to: "/app/$slug",
              params: { slug: selectedSlug },
            });
          }}
        >
          <FieldGroup className="gap-5">
            <Field className="gap-2">
              <FieldLabel htmlFor="select-mosque">Pilih Masjid</FieldLabel>
              <Select
                items={selectItems}
                value={selectedSlug}
                onValueChange={(value) => setSelectedSlug(value ?? "")}
              >
                <SelectTrigger id="select-mosque" className="h-11 w-full">
                  <SelectValue placeholder="Pilih masjid yang ingin dikelola" />
                </SelectTrigger>
                <SelectContent>
                  <SelectGroup>
                    {memberships.map((m) => (
                      <SelectItem key={m.mosqueId} value={m.mosqueSlug}>
                        {m.mosqueName} ({ROLE_LABELS[m.role]})
                      </SelectItem>
                    ))}
                  </SelectGroup>
                </SelectContent>
              </Select>
              {selectedMembership && (
                <FieldDescription className="flex items-center justify-between gap-2 text-xs">
                  <code>/{selectedMembership.mosqueSlug}</code>
                  <Badge variant="secondary">{ROLE_LABELS[selectedMembership.role]}</Badge>
                </FieldDescription>
              )}
            </Field>
          </FieldGroup>

          <Button type="submit" className="h-11 w-full" disabled={!selectedSlug}>
            Masuk ke Dashboard
          </Button>
        </form>
      )}

      <div className="mt-6 flex flex-col gap-2 text-center text-sm text-muted-foreground">
        {canAddMosque && memberships.length > 0 && (
          <p>
            Ingin mengelola masjid lain?{" "}
            <Link
              to="/register"
              className="font-medium text-foreground underline underline-offset-4 hover:text-primary"
            >
              Daftar masjid baru ({memberships.length}/{MAX_ACTIVE_MOSQUES_PER_USER})
            </Link>
          </p>
        )}
        <Link to="/" className="text-xs underline underline-offset-4 hover:text-foreground">
          Kembali ke beranda Idarah
        </Link>
      </div>
    </AuthSplitLayout>
  );
}
