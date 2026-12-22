import { createFileRoute, redirect, useRouter } from "@tanstack/react-router";
import { KeyRound } from "lucide-react";
import { useState, type SubmitEvent } from "react";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { completeFirstPasswordChangeFn, getAppBootStateFn } from "@/modules/onboarding/server";

export const Route = createFileRoute("/change-password")({
  loader: async () => {
    const boot = await getAppBootStateFn();
    if (!boot.user) {
      throw redirect({ to: "/login" });
    }
    if (!boot.user.mustChangePassword) {
      throw redirect({ to: "/app" });
    }
    return { email: boot.user.email };
  },
  component: ChangePasswordPage,
});

function ChangePasswordPage() {
  const { email } = Route.useLoaderData();
  const router = useRouter();
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function handleSubmit(e: SubmitEvent<HTMLFormElement>) {
    e.preventDefault();
    setError(null);
    if (newPassword !== confirmPassword) {
      setError("Konfirmasi password baru tidak cocok.");
      return;
    }
    setBusy(true);
    try {
      const res = await completeFirstPasswordChangeFn({
        data: { currentPassword, newPassword },
      });
      await router.invalidate();
      if (res.mode === "saas" && res.redirectSlug) {
        await router.navigate({ to: `/app/${res.redirectSlug}` });
      } else {
        await router.navigate({ to: "/app" });
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Gagal mengganti password.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="min-h-screen bg-muted/30 flex items-center justify-center p-4">
      <Card className="w-full max-w-md">
        <CardHeader className="text-center space-y-2">
          <div className="mx-auto h-10 w-10 rounded-lg bg-primary text-primary-foreground flex items-center justify-center">
            <KeyRound className="h-5 w-5" />
          </div>
          <CardTitle>Wajib Ganti Password</CardTitle>
          <CardDescription>
            Demi keamanan akun <strong>{email}</strong>, ganti password sementara sebelum mengakses
            dashboard.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSubmit} className="space-y-4">
            {error && <Alert variant="destructive">{error}</Alert>}
            <div className="space-y-1.5">
              <Label htmlFor="cp-current">Password Sementara Saat Ini</Label>
              <Input
                id="cp-current"
                type="password"
                required
                value={currentPassword}
                onChange={(e) => setCurrentPassword(e.target.value)}
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="cp-new">Password Baru (min. 8 karakter)</Label>
              <Input
                id="cp-new"
                type="password"
                minLength={8}
                required
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="cp-confirm">Ulangi Password Baru</Label>
              <Input
                id="cp-confirm"
                type="password"
                minLength={8}
                required
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
              />
            </div>
            <Button type="submit" className="w-full" disabled={busy}>
              {busy ? "Menyimpan..." : "Simpan Password & Masuk"}
            </Button>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}
