import { createFileRoute, redirect, useRouter } from "@tanstack/react-router";
import { Building2 } from "lucide-react";
import { useState, type SubmitEvent } from "react";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { getAppBootStateFn, setupSelfHostMosqueFn } from "@/modules/onboarding/server";

export const Route = createFileRoute("/setup")({
  loader: async () => {
    const boot = await getAppBootStateFn();
    if (boot.mode !== "self-host" || boot.initialized) {
      throw redirect({ to: "/" });
    }
    return boot;
  },
  component: SetupPage,
});

function SetupPage() {
  const router = useRouter();
  const [mosqueName, setMosqueName] = useState("");
  const [mosqueAddress, setMosqueAddress] = useState("");
  const [mosquePhone, setMosquePhone] = useState("");
  const [adminName, setAdminName] = useState("");
  const [adminEmail, setAdminEmail] = useState("");
  const [adminPassword, setAdminPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function handleSubmit(e: SubmitEvent<HTMLFormElement>) {
    e.preventDefault();
    setError(null);
    setBusy(true);
    try {
      await setupSelfHostMosqueFn({
        data: {
          mosqueName,
          mosqueAddress: mosqueAddress || undefined,
          mosquePhone: mosquePhone || undefined,
          adminName,
          adminEmail,
          adminPassword,
        },
      });
      await router.navigate({ to: "/app" });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Gagal melakukan setup awal.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="min-h-screen bg-muted/30 flex items-center justify-center p-4">
      <Card className="w-full max-w-lg">
        <CardHeader className="text-center space-y-2">
          <div className="mx-auto h-10 w-10 rounded-lg bg-primary text-primary-foreground flex items-center justify-center">
            <Building2 className="h-5 w-5" />
          </div>
          <CardTitle>Setup Awal Idarah (Self-Host)</CardTitle>
          <CardDescription>
            Buat profil masjid default dan akun Admin/Ketua pertama. Setelah selesai, halaman ini
            akan dinonaktifkan secara otomatis.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSubmit} className="space-y-4">
            {error && <Alert variant="destructive">{error}</Alert>}
            <div className="space-y-1.5">
              <Label htmlFor="s-name">Nama Masjid</Label>
              <Input
                id="s-name"
                required
                value={mosqueName}
                onChange={(e) => setMosqueName(e.target.value)}
              />
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="s-addr">Alamat (Opsional)</Label>
                <Input
                  id="s-addr"
                  value={mosqueAddress}
                  onChange={(e) => setMosqueAddress(e.target.value)}
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="s-phone">Telepon (Opsional)</Label>
                <Input
                  id="s-phone"
                  value={mosquePhone}
                  onChange={(e) => setMosquePhone(e.target.value)}
                />
              </div>
            </div>
            <div className="border-t pt-4 space-y-3">
              <div className="space-y-1.5">
                <Label htmlFor="s-aname">Nama Admin / Ketua</Label>
                <Input
                  id="s-aname"
                  required
                  value={adminName}
                  onChange={(e) => setAdminName(e.target.value)}
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="s-aemail">Email Admin</Label>
                <Input
                  id="s-aemail"
                  type="email"
                  required
                  value={adminEmail}
                  onChange={(e) => setAdminEmail(e.target.value)}
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="s-apw">Password (min. 8 karakter)</Label>
                <Input
                  id="s-apw"
                  type="password"
                  minLength={8}
                  required
                  value={adminPassword}
                  onChange={(e) => setAdminPassword(e.target.value)}
                />
              </div>
            </div>
            <Button type="submit" className="w-full" disabled={busy}>
              {busy ? "Menyimpan..." : "Mulai Menggunakan Idarah"}
            </Button>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}
