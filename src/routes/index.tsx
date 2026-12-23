import { createFileRoute, Link, redirect } from "@tanstack/react-router";
import { Building2, ShieldCheck } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { SaasRegisterForm } from "@/modules/onboarding/SaasRegisterForm";
import { getAppBootStateFn, getPublicMosqueFn } from "@/modules/onboarding/server";

export const Route = createFileRoute("/")({
  loader: async () => {
    const boot = await getAppBootStateFn();
    if (boot.mode === "self-host") {
      if (!boot.initialized) {
        throw redirect({ to: "/setup" });
      }
      const pub = await getPublicMosqueFn();
      return { boot, mosque: pub.mosque };
    }
    return { boot, mosque: null };
  },
  component: IndexPage,
});

function IndexPage() {
  const { boot, mosque } = Route.useLoaderData();

  if (boot.mode === "self-host") {
    return (
      <div className="min-h-screen bg-muted/30 flex flex-col">
        <header className="border-b bg-card">
          <div className="max-w-4xl mx-auto px-4 h-16 flex items-center justify-between">
            <div className="flex items-center gap-2 font-semibold">
              <Building2 className="size-5 text-primary" />
              <span>{mosque?.name ?? "Idarah"}</span>
            </div>
            <Button
              render={<Link to={boot.user ? "/app" : "/login"} />}
              nativeButton={false}
              size="sm"
              variant="outline"
            >
              {boot.user ? "Buka Dashboard" : "Login Pengurus"}
            </Button>
          </div>
        </header>
        <main className="max-w-4xl mx-auto px-4 py-12 flex flex-col gap-6 w-full">
          <Card>
            <CardHeader>
              <Badge variant="secondary" className="w-fit">
                Halaman Publik Transparan
              </Badge>
              <CardTitle className="text-2xl mt-2">{mosque?.name}</CardTitle>
              <CardDescription>
                {mosque?.address || "Profil publik masjid dikelola oleh pengurus DKM."}
              </CardDescription>
            </CardHeader>
            <CardContent className="text-sm text-muted-foreground flex flex-col gap-2">
              {mosque?.phone && <p>Telepon: {mosque.phone}</p>}
              {mosque?.email && <p>Email: {mosque.email}</p>}
              <p className="pt-2">
                Ringkasan keuangan publik, struktur pengurus aktif, program kerja, dan dokumentasi
                kegiatan akan tampil di halaman ini pada fase berikutnya.
              </p>
            </CardContent>
          </Card>
        </main>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-muted/30">
      <header className="border-b bg-card">
        <div className="max-w-5xl mx-auto px-4 h-16 flex items-center justify-between">
          <div className="flex items-center gap-2 font-bold text-lg">
            <Building2 className="size-5 text-primary" />
            <span>Idarah</span>
          </div>
          <div className="flex items-center gap-2">
            {boot.user ? (
              <Button render={<Link to="/app" />} nativeButton={false} size="sm">
                Dashboard Saya
              </Button>
            ) : (
              <Button
                render={<Link to="/login" />}
                nativeButton={false}
                size="sm"
                variant="outline"
              >
                Login Pengurus
              </Button>
            )}
          </div>
        </div>
      </header>

      <main className="max-w-5xl mx-auto px-4 py-12 grid gap-8 lg:grid-cols-2 items-start">
        <div className="flex flex-col gap-4">
          <Badge variant="secondary">Mode SaaS · Multi-Masjid</Badge>
          <h1 className="text-3xl font-bold tracking-tight leading-tight">
            Administrasi DKM yang tertib, amanah, dan transparan.
          </h1>
          <p className="text-muted-foreground">
            Daftarkan masjid Anda untuk mengelola kelembagaan, arsip surat &amp; jamaah, keuangan
            berbasis ISAK 35, serta pengawasan internal dengan jejak audit lengkap.
          </p>
          <div className="flex items-center gap-2 text-sm text-muted-foreground pt-2">
            <ShieldCheck className="size-4 text-primary" />
            <span>Isolasi data per masjid &amp; onboarding pengurus tanpa SMTP.</span>
          </div>
        </div>

        <SaasRegisterForm userEmail={boot.user?.email ?? null} />
      </main>
    </div>
  );
}
