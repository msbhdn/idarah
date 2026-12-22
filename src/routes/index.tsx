import { createFileRoute, Link, redirect, useRouter } from "@tanstack/react-router";
import { Building2, ShieldCheck } from "lucide-react";
import { useState, type SubmitEvent } from "react";
import { Alert } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  getAppBootStateFn,
  getPublicMosqueFn,
  registerSaasMosqueFn,
} from "@/modules/onboarding/server";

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
  const router = useRouter();
  const [mosqueName, setMosqueName] = useState("");
  const [slug, setSlug] = useState("");
  const [mosqueAddress, setMosqueAddress] = useState("");
  const [adminName, setAdminName] = useState("");
  const [adminEmail, setAdminEmail] = useState("");
  const [adminPassword, setAdminPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  if (boot.mode === "self-host") {
    return (
      <div className="min-h-screen bg-muted/30 flex flex-col">
        <header className="border-b bg-card">
          <div className="max-w-4xl mx-auto px-4 h-16 flex items-center justify-between">
            <div className="flex items-center gap-2 font-semibold">
              <Building2 className="h-5 w-5 text-primary" />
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
        <main className="max-w-4xl mx-auto px-4 py-12 space-y-6 w-full">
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
            <CardContent className="text-sm text-muted-foreground space-y-2">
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

  async function handleRegister(e: SubmitEvent<HTMLFormElement>) {
    e.preventDefault();
    setError(null);
    setBusy(true);
    try {
      const res = await registerSaasMosqueFn({
        data: {
          mosqueName,
          slug,
          mosqueAddress: mosqueAddress || undefined,
          ...(boot.user
            ? {}
            : {
                adminName,
                adminEmail,
                adminPassword,
              }),
        },
      });
      await router.navigate({ to: `/app/${res.mosqueSlug}` });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Gagal mendaftarkan masjid.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="min-h-screen bg-muted/30">
      <header className="border-b bg-card">
        <div className="max-w-5xl mx-auto px-4 h-16 flex items-center justify-between">
          <div className="flex items-center gap-2 font-bold text-lg">
            <Building2 className="h-5 w-5 text-primary" />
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
        <div className="space-y-4">
          <Badge variant="secondary">Mode SaaS · Multi-Masjid</Badge>
          <h1 className="text-3xl font-bold tracking-tight leading-tight">
            Administrasi DKM yang tertib, amanah, dan transparan.
          </h1>
          <p className="text-muted-foreground">
            Daftarkan masjid Anda untuk mengelola kelembagaan, arsip surat &amp; jamaah, keuangan
            berbasis ISAK 35, serta pengawasan internal dengan jejak audit lengkap.
          </p>
          <div className="flex items-center gap-2 text-sm text-muted-foreground pt-2">
            <ShieldCheck className="h-4 w-4 text-primary" />
            <span>Isolasi data per masjid &amp; onboarding pengurus tanpa SMTP.</span>
          </div>
        </div>

        <Card>
          <CardHeader>
            <CardTitle>Daftarkan Masjid Baru</CardTitle>
            <CardDescription>
              {boot.user
                ? `Masjid baru akan ditambahkan ke akun ${boot.user.email} sebagai Admin/Ketua.`
                : "Buat ruang kerja masjid baru sekaligus akun Admin/Ketua pertama."}
            </CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleRegister} className="space-y-4">
              {error && <Alert variant="destructive">{error}</Alert>}
              <div className="space-y-1.5">
                <Label htmlFor="m-name">Nama Masjid</Label>
                <Input
                  id="m-name"
                  required
                  placeholder="Masjid Al-Ikhlas"
                  value={mosqueName}
                  onChange={(e) => {
                    const val = e.target.value;
                    setMosqueName(val);
                    if (!slug) {
                      setSlug(
                        val
                          .toLowerCase()
                          .replace(/[^a-z0-9]+/g, "-")
                          .replace(/^-+|-+$/g, "")
                          .slice(0, 48)
                      );
                    }
                  }}
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="m-slug">Slug URL Publik</Label>
                <Input
                  id="m-slug"
                  required
                  placeholder="masjid-al-ikhlas"
                  value={slug}
                  onChange={(e) => setSlug(e.target.value.toLowerCase())}
                />
                <p className="text-xs text-muted-foreground">
                  Halaman publik akan tersedia di <code>/{slug || "nama-masjid"}</code>
                </p>
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="m-addr">Alamat (Opsional)</Label>
                <Input
                  id="m-addr"
                  placeholder="Jl. Merdeka No. 10, Bandung"
                  value={mosqueAddress}
                  onChange={(e) => setMosqueAddress(e.target.value)}
                />
              </div>

              {!boot.user && (
                <>
                  <div className="space-y-1.5 pt-2 border-t">
                    <Label htmlFor="a-name">Nama Admin / Ketua</Label>
                    <Input
                      id="a-name"
                      required
                      value={adminName}
                      onChange={(e) => setAdminName(e.target.value)}
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="a-email">Email Login</Label>
                    <Input
                      id="a-email"
                      type="email"
                      required
                      value={adminEmail}
                      onChange={(e) => setAdminEmail(e.target.value)}
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="a-pw">Password (min. 8 karakter)</Label>
                    <Input
                      id="a-pw"
                      type="password"
                      minLength={8}
                      required
                      value={adminPassword}
                      onChange={(e) => setAdminPassword(e.target.value)}
                    />
                  </div>
                </>
              )}

              <Button type="submit" className="w-full" disabled={busy}>
                {busy ? "Mendaftarkan..." : "Daftar Masjid Sekarang"}
              </Button>
            </form>
          </CardContent>
        </Card>
      </main>
    </div>
  );
}
